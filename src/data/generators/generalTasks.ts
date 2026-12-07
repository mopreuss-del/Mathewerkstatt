import type {MathQuestion, TaskDifficulty} from '../../types/math';
import {
  assembleDiverseRound,
  buildRichQuestion,
  fmtDe,
  fmtUnit,
  gcd,
  makeUniqueDistractors,
  numericDistractors,
  simplifyFraction,
  type ArchetypeFactory,
  type SeededRng,
} from '../../utils/taskEngine';

function scaleInt(
  d: TaskDifficulty,
  rng: SeededRng,
  lo: [number, number, number],
  hi: [number, number, number],
): number {
  const idx = d === 'leicht' ? 0 : d === 'mittel' ? 1 : 2;
  return rng.int(lo[idx], hi[idx]);
}

function fmtSigned(value: number): string {
  if (value === 0) return '';
  return value < 0 ? ` − ${Math.abs(value)}` : ` + ${value}`;
}

function fmtLinearTerm(m: number, variable = 'x'): string {
  if (m === 1) return variable;
  if (m === -1) return `−${variable}`;
  return m < 0 ? `−${Math.abs(m)}${variable}` : `${m}${variable}`;
}

function fmtLinearEq(m: number, b: number): string {
  return `y = ${fmtLinearTerm(m)}${fmtSigned(b)}`;
}

function fmtFrac(n: number, d: number): string {
  const [sn, sd] = simplifyFraction(n, d);
  return sd === 1 ? `${sn}` : `${sn}/${sd}`;
}

function nonZeroInt(rng: SeededRng, min: number, max: number): number {
  let v = 0;
  for (let i = 0; i < 12; i++) {
    v = rng.int(min, max);
    if (v !== 0) return v;
  }
  return max !== 0 ? max : 1;
}

function fmtIntDe(value: number): string {
  const rounded = Math.round(value);
  const sign = rounded < 0 ? '−' : '';
  return sign + Math.abs(rounded).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

// ===========================================================================
// 1. FUNKTION
// ===========================================================================

const linearFunctionFactories: ArchetypeFactory[] = [
  {
    archetype: 'lin-eval',
    build: (rng, d) => {
      const m = d === 'leicht' ? rng.int(1, 5) : nonZeroInt(rng, d === 'mittel' ? -4 : -7, d === 'mittel' ? 6 : 8);
      const b = d === 'leicht' ? rng.int(-4, 6) : rng.int(-9, 12);
      const x = d === 'leicht' ? rng.int(1, 6) : nonZeroInt(rng, -5, 7);
      const y = m * x + b;
      return buildRichQuestion({
        expression: `${fmtLinearEq(m, b)}   für   x = ${x}`,
        prompt: 'Berechne den Funktionswert y.',
        correctLabel: fmtDe(y, 0),
        wrongLabels: numericDistractors(y, [m * x - b, (m + b) * x, m + x + b, -y], '', 0, true),
        hint: 'Setze den x-Wert in die Gleichung ein und rechne Punkt vor Strich.',
        explain: `y = ${m} · (${x})${fmtSigned(b)} = ${m * x}${fmtSigned(b)} = ${y}.`,
        steps: [
          {label: 'Einsetzen', math: `y = ${m} · ${x < 0 ? `(${x})` : x}${fmtSigned(b)}`},
          {label: 'Multiplizieren', math: `y = ${m * x}${fmtSigned(b)}`},
          {label: 'Ergebnis', math: `y = ${y}`},
        ],
        tag: 'Rechnen',
        archetype: 'lin-eval',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: y, prefix: 'y =', quickKeys: ['-']},
      });
    },
  },
  {
    archetype: 'lin-slope',
    build: (rng, d) => {
      const m = d === 'leicht' ? rng.int(1, 5) : nonZeroInt(rng, -5, 6);
      const x1 = d === 'leicht' ? 0 : rng.int(-3, 3);
      const dx = rng.int(1, d === 'leicht' ? 3 : 5);
      const x2 = x1 + dx;
      const y1 = rng.int(-5, 7);
      const y2 = y1 + m * dx;
      return buildRichQuestion({
        expression: `A(${x1} | ${y1})   und   B(${x2} | ${y2})`,
        prompt: 'Bestimme die Steigung m der Geraden durch A und B.',
        correctLabel: fmtDe(m, 0),
        wrongLabels: numericDistractors(m, [y2 - y1, -m, m + 1, m - 2], '', 0, true),
        hint: 'Nutze das Steigungsdreieck: m = (y₂ − y₁) : (x₂ − x₁).',
        explain: `Δy = ${y2} − (${y1}) = ${y2 - y1}, Δx = ${x2} − (${x1}) = ${dx}. Also m = ${y2 - y1} : ${dx} = ${m}.`,
        steps: [
          {label: 'Formel', math: 'm = (y₂ − y₁) / (x₂ − x₁)'},
          {label: 'Differenzen', math: `m = (${y2} − ${y1 < 0 ? `(${y1})` : y1}) / (${x2} − ${x1 < 0 ? `(${x1})` : x1}) = ${y2 - y1} / ${dx}`},
          {label: 'Steigung', math: `m = ${m}`},
        ],
        tag: 'Rechnen',
        archetype: 'lin-slope',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: m, prefix: 'm =', quickKeys: ['-']},
      });
    },
  },
  {
    archetype: 'lin-intercept',
    build: (rng, d) => {
      const m = d === 'leicht' ? rng.int(1, 4) : nonZeroInt(rng, -5, 6);
      const b = rng.int(-8, 10);
      const x = nonZeroInt(rng, d === 'leicht' ? 1 : -4, 6);
      const y = m * x + b;
      return buildRichQuestion({
        expression: `m = ${m},   P(${x} | ${y})`,
        prompt: 'Berechne den y-Achsenabschnitt b der Geraden y = mx + b.',
        correctLabel: fmtDe(b, 0),
        wrongLabels: numericDistractors(b, [y + m * x, -b, y - m, b + 2], '', 0, true),
        hint: 'Setze m, x und y in y = mx + b ein und stelle nach b um.',
        explain: `${y} = ${m} · ${x < 0 ? `(${x})` : x} + b → b = ${y} − (${m * x}) = ${b}.`,
        steps: [
          {label: 'Einsetzen', math: `${y} = ${m} · ${x < 0 ? `(${x})` : x} + b`},
          {label: 'Umstellen', math: `b = ${y} − ${m * x < 0 ? `(${m * x})` : m * x}`},
          {label: 'Ergebnis', math: `b = ${b}`},
        ],
        tag: 'Umkehraufgabe',
        archetype: 'lin-intercept',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: b, prefix: 'b =', quickKeys: ['-']},
      });
    },
  },
  {
    archetype: 'lin-zero',
    build: (rng, d) => {
      const m = d === 'leicht' ? rng.int(1, 4) : nonZeroInt(rng, -5, 6);
      const x0 = nonZeroInt(rng, d === 'leicht' ? -4 : -7, d === 'leicht' ? 5 : 7);
      const b = -m * x0;
      return buildRichQuestion({
        expression: `${fmtLinearEq(m, b)}`,
        prompt: 'Berechne die Nullstelle (wo y = 0 ist).',
        correctLabel: `x = ${x0}`,
        wrongLabels: makeUniqueDistractors(
          `x = ${x0}`,
          [`x = ${-x0}`, `x = ${b}`, `x = ${m}`, `x = ${x0 + 2}`],
          (k) => `x = ${x0 + k}`,
        ),
        hint: 'Setze y = 0 und löse die lineare Gleichung nach x auf.',
        explain: `0 = ${fmtLinearTerm(m)}${fmtSigned(b)} → ${fmtLinearTerm(m)} = ${-b} → x = ${x0}.`,
        steps: [
          {label: 'Nullsetzen', math: `0 = ${fmtLinearTerm(m)}${fmtSigned(b)}`},
          {label: 'Isolieren', math: `${fmtLinearTerm(m)} = ${-b}`},
          {label: 'Teilen', math: `x = ${-b} : (${m}) = ${x0}`},
        ],
        tag: 'Umkehraufgabe',
        archetype: 'lin-zero',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: x0, prefix: 'x =', quickKeys: ['-']},
      });
    },
  },
  {
    archetype: 'lin-point-check',
    build: (rng, d) => {
      const m = nonZeroInt(rng, d === 'leicht' ? 1 : -4, 5);
      const b = rng.int(-6, 6);
      const x = nonZeroInt(rng, d === 'leicht' ? 1 : -4, 5);
      const trueY = m * x + b;
      const mode = rng.pick(['on', 'above', 'below'] as const);
      const offset = mode === 'on' ? 0 : mode === 'above' ? rng.int(1, 4) : -rng.int(1, 4);
      const py = trueY + offset;
      const correct =
        mode === 'on'
          ? 'Ja, P liegt auf der Geraden'
          : mode === 'above'
            ? 'Nein, P liegt oberhalb'
            : 'Nein, P liegt unterhalb';
      return buildRichQuestion({
        expression: `${fmtLinearEq(m, b)};   P(${x} | ${py})`,
        prompt: 'Führe eine Punktprobe durch: Liegt P auf der Geraden?',
        correctLabel: correct,
        wrongLabels: [
          'Ja, P liegt auf der Geraden',
          'Nein, P liegt oberhalb',
          'Nein, P liegt unterhalb',
          'Nur bei vertauschten Koordinaten',
        ].filter((l) => l !== correct),
        hint: `Setze x = ${x} in die Funktionsgleichung ein und vergleiche mit y = ${py}.`,
        explain: `Bei x = ${x} ist y = ${m} · ${x < 0 ? `(${x})` : x}${fmtSigned(b)} = ${trueY}. Der Punkt hat y = ${py}.`,
        visual: {kind: 'coordinate', x: Math.max(-5, Math.min(5, x)), y: Math.max(-5, Math.min(5, py)), label: `P(${x}|${py})`},
        tag: 'Grafik',
        archetype: 'lin-point-check',
        difficulty: d,
        rng,
        forceChoice: true,
      });
    },
  },
  {
    archetype: 'lin-equation',
    build: (rng, d) => {
      const m = nonZeroInt(rng, d === 'leicht' ? 1 : -5, 6);
      const b = nonZeroInt(rng, -7, 8);
      const correct = fmtLinearEq(m, b);
      return buildRichQuestion({
        expression: `Steigung m = ${m},   Schnittpunkt (0 | ${b})`,
        prompt: 'Welche Funktionsgleichung gehört zu dieser Geraden?',
        correctLabel: correct,
        wrongLabels: makeUniqueDistractors(
          correct,
          [fmtLinearEq(b, m), fmtLinearEq(m, -b), fmtLinearEq(-m, b), fmtLinearEq(m + 1, b)],
          (k) => fmtLinearEq(m, b + k),
        ),
        hint: 'In y = mx + b ist m die Steigung und b die y-Koordinate bei x = 0.',
        explain: `Mit m = ${m} und b = ${b} lautet die Gleichung ${correct}.`,
        tag: 'Konzept',
        archetype: 'lin-equation',
        difficulty: d,
        rng,
        forceChoice: true,
      });
    },
  },
  {
    archetype: 'lin-tariff',
    build: (rng, d) => {
      const scenarios = [
        {name: 'E-Scooter-Verleih', base: rng.int(1, 3), unit: rng.pick([0.2, 0.25, 0.5]), qty: rng.pick([10, 12, 16, 20]), unitLabel: 'Minuten'},
        {name: 'Taxifahrt', base: rng.int(3, 6), unit: rng.pick([1.5, 2, 2.5]), qty: rng.int(4, 12), unitLabel: 'km'},
        {name: 'Fahrradverleih', base: rng.int(4, 9), unit: rng.int(2, 5), qty: rng.int(3, 8), unitLabel: 'Stunden'},
        {name: 'Handytarif', base: rng.int(8, 15), unit: rng.pick([0.5, 1, 2]), qty: rng.int(3, 10), unitLabel: 'GB extra'},
      ];
      const sc = rng.pick(scenarios);
      const total = Number((sc.base + sc.unit * sc.qty).toFixed(2));
      return buildRichQuestion({
        story: `Bei einem ${sc.name} zahlt man ${fmtDe(sc.base)} € Grundgebühr plus ${fmtDe(sc.unit)} € pro ${sc.unitLabel === 'Minuten' ? 'Minute' : sc.unitLabel === 'Stunden' ? 'Stunde' : sc.unitLabel}.`,
        expression: `y = ${fmtDe(sc.unit)}x + ${fmtDe(sc.base)}   für   x = ${sc.qty}`,
        prompt: `Wie hoch sind die Gesamtkosten für ${sc.qty} ${sc.unitLabel}?`,
        correctLabel: fmtUnit(total, '€'),
        wrongLabels: numericDistractors(total, [sc.unit * sc.qty, sc.base * sc.qty + sc.unit, total + sc.base], '€'),
        hint: 'Multipliziere Preis pro Einheit mit der Menge und addiere die Grundgebühr.',
        explain: `${fmtDe(sc.unit)} · ${sc.qty} + ${fmtDe(sc.base)} = ${fmtDe(sc.unit * sc.qty)} + ${fmtDe(sc.base)} = ${fmtDe(total)} €.`,
        tag: 'Alltag',
        archetype: 'lin-tariff',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: total, unit: '€', quickKeys: [',']},
      });
    },
  },
  {
    archetype: 'lin-concept',
    build: (rng, d) => {
      const bank = [
        {
          expr: 'Definition einer Funktion',
          prompt: 'Welche Aussage beschreibt eine Funktion richtig?',
          ok: 'Jedem x-Wert wird genau ein y-Wert zugeordnet.',
          bad: ['Jedem x-Wert werden mehrere y-Werte zugeordnet.', 'Jeder Graph ist eine Gerade.', 'x und y müssen immer gleich sein.'],
          hint: 'Eindeutigkeit ist entscheidend: ein Eingabewert → ein Ausgabewert.',
          exp: 'Eine Funktion ordnet jedem x-Wert eindeutig genau einen y-Wert zu.',
        },
        {
          expr: 'Parallele Geraden',
          prompt: 'Woran erkennst du, dass zwei Geraden parallel sind?',
          ok: 'Sie haben dieselbe Steigung m.',
          bad: ['Sie haben denselben y-Achsenabschnitt b.', 'Ihre Steigungen ergeben zusammen 0.', 'Sie schneiden beide den Ursprung.'],
          hint: 'Parallel bedeutet: gleich steil!',
          exp: 'Zwei Geraden y = m₁x + b₁ und y = m₂x + b₂ sind parallel, wenn m₁ = m₂.',
        },
        {
          expr: 'Fallende Gerade',
          prompt: 'Wann fällt der Graph von y = mx + b von links nach rechts?',
          ok: 'Wenn die Steigung m negativ ist (m < 0).',
          bad: ['Wenn b negativ ist (b < 0).', 'Wenn m größer als 1 ist.', 'Wenn b = 0 ist.'],
          hint: 'Die Richtung hängt nur vom Vorzeichen der Steigung ab.',
          exp: 'Ist m < 0, sinkt y, wenn x wächst – die Gerade fällt.',
        },
        {
          expr: 'Ursprungsgerade (proportional)',
          prompt: 'Welche Eigenschaft hat jede proportionale Funktion y = k · x?',
          ok: 'Ihr Graph verläuft durch den Ursprung (0 | 0).',
          bad: ['Sie ist immer waagerecht.', 'Sie schneidet die y-Achse bei (0 | k).', 'Sie hat keine Nullstelle.'],
          hint: 'Setze x = 0 in y = k · x ein.',
          exp: 'Für x = 0 ist y = k · 0 = 0, also liegt (0 | 0) immer auf der Geraden.',
        },
      ];
      const q = rng.pick(bank);
      return buildRichQuestion({
        expression: q.expr,
        prompt: q.prompt,
        correctLabel: q.ok,
        wrongLabels: q.bad,
        hint: q.hint,
        explain: q.exp,
        tag: 'Konzept',
        archetype: 'lin-concept',
        difficulty: d,
        rng,
        forceChoice: true,
      });
    },
  },
];

const lgsFactories: ArchetypeFactory[] = [
  {
    archetype: 'lgs-sum-diff',
    build: (rng, d) => {
      const x = scaleInt(d, rng, [2, 3, -6], [8, 12, 14]);
      const y = scaleInt(d, rng, [1, -4, -8], [7, 9, 12]);
      const sum = x + y;
      const diff = x - y;
      const correct = `x = ${x}, y = ${y}`;
      return buildRichQuestion({
        expression: `I: x + y = ${sum}   |   II: x − y = ${diff}`,
        prompt: 'Welches Zahlenpaar löst das lineare Gleichungssystem?',
        correctLabel: correct,
        wrongLabels: makeUniqueDistractors(
          correct,
          [`x = ${y}, y = ${x}`, `x = ${x + 1}, y = ${y - 1}`, `x = ${x - 1}, y = ${y + 1}`, `x = ${x + 2}, y = ${y}`],
          (k) => `x = ${x + k}, y = ${y}`,
        ),
        hint: 'Addiere beide Gleichungen: y fällt weg und du erhältst 2x.',
        explain: `I + II: 2x = ${sum + diff} → x = ${x}. Eingesetzt in I: y = ${sum} − (${x}) = ${y}.`,
        steps: [
          {label: 'I + II addieren', math: `2x = ${sum} + (${diff}) = ${sum + diff}`},
          {label: 'x berechnen', math: `x = ${x}`},
          {label: 'y berechnen', math: `y = ${sum} − ${x < 0 ? `(${x})` : x} = ${y}`},
        ],
        tag: 'Rechnen',
        archetype: 'lgs-sum-diff',
        difficulty: d,
        rng,
        forceChoice: true,
      });
    },
  },
  {
    archetype: 'lgs-scaled',
    build: (rng, d) => {
      const a = rng.int(2, d === 'leicht' ? 3 : 5);
      const x = rng.int(d === 'leicht' ? 1 : -4, 7);
      const y = rng.int(d === 'leicht' ? 1 : -4, 8);
      const c1 = a * x + y;
      const c2 = x - y;
      return buildRichQuestion({
        expression: `I: ${a}x + y = ${c1}   |   II: x − y = ${c2}`,
        prompt: 'Berechne zuerst den Wert für x.',
        correctLabel: fmtDe(x, 0),
        wrongLabels: numericDistractors(x, [y, x + 1, x - 1, -x], '', 0, true),
        hint: `Addiere Gleichung I und II: (${a} + 1)x = ${c1} + (${c2}).`,
        explain: `(${a + 1})x = ${c1 + c2} → x = ${x} (und y = ${y}).`,
        steps: [
          {label: 'Additionsverfahren', math: `${a + 1}x = ${c1 + c2}`},
          {label: 'Division', math: `x = ${c1 + c2} : ${a + 1} = ${x}`},
        ],
        tag: 'Rechnen',
        archetype: 'lgs-scaled',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: x, prefix: 'x =', quickKeys: ['-']},
      });
    },
  },
  {
    archetype: 'lgs-subst',
    build: (rng, d) => {
      const m = rng.int(2, d === 'leicht' ? 3 : 5);
      const b = rng.int(-4, 6);
      const x = rng.int(1, d === 'leicht' ? 5 : 8);
      const y = m * x + b;
      const total = x + y;
      return buildRichQuestion({
        expression: `I: ${fmtLinearEq(m, b)}   |   II: x + y = ${total}`,
        prompt: 'Bestimme x mit dem Einsetzungsverfahren.',
        correctLabel: fmtDe(x, 0),
        wrongLabels: numericDistractors(x, [y, x + 2, Math.max(0, x - 1), total - b], '', 0, true),
        hint: `Ersetze y in Gleichung II durch ${fmtLinearTerm(m)}${fmtSigned(b)}.`,
        explain: `x + (${fmtLinearTerm(m)}${fmtSigned(b)}) = ${total} → ${m + 1}x = ${total - b} → x = ${x}.`,
        steps: [
          {label: 'Einsetzen', math: `x + ${fmtLinearTerm(m)}${fmtSigned(b)} = ${total}`},
          {label: 'Zusammenfassen', math: `${m + 1}x = ${total - b}`},
          {label: 'Ergebnis', math: `x = ${x} (y = ${y})`},
        ],
        tag: 'Rechnen',
        archetype: 'lgs-subst',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: x, prefix: 'x =', quickKeys: ['-']},
      });
    },
  },
  {
    archetype: 'lgs-intersect',
    build: (rng, d) => {
      const m1 = rng.int(1, 4);
      let m2 = rng.int(-3, 5);
      if (m2 === m1) m2 = m1 + 1;
      const x0 = rng.int(d === 'leicht' ? 1 : -3, 5);
      const b1 = rng.int(-4, 6);
      const y0 = m1 * x0 + b1;
      const b2 = y0 - m2 * x0;
      const correct = `S(${x0} | ${y0})`;
      return buildRichQuestion({
        expression: `f: ${fmtLinearEq(m1, b1)}   |   g: ${fmtLinearEq(m2, b2)}`,
        prompt: 'Wo schneiden sich die beiden Geraden?',
        correctLabel: correct,
        wrongLabels: makeUniqueDistractors(
          correct,
          [`S(${y0} | ${x0})`, `S(${-x0} | ${y0})`, `S(${x0 + 1} | ${y0 + m1})`, `S(${x0} | ${y0 + 2})`],
          (k) => `S(${x0 + k} | ${y0})`,
        ),
        hint: 'Setze beide Gleichungen gleich: f(x) = g(x), und berechne dann y.',
        explain: `Gleichsetzen liefert (${m1 - m2})x = ${b2 - b1} → x = ${x0}. Eingesetzt: y = ${y0}.`,
        tag: 'Grafik',
        archetype: 'lgs-intersect',
        difficulty: d,
        rng,
        forceChoice: true,
      });
    },
  },
  {
    archetype: 'lgs-story',
    build: (rng, d) => {
      const variant = rng.pick(['animals', 'tickets', 'numbers'] as const);
      if (variant === 'animals') {
        const hens = rng.int(3, d === 'leicht' ? 8 : 14);
        const sheep = rng.int(2, d === 'leicht' ? 7 : 12);
        const heads = hens + sheep;
        const legs = 2 * hens + 4 * sheep;
        return buildRichQuestion({
          story: `Auf einem Bauernhof leben Hühner (2 Beine) und Schafe (4 Beine). Zusammen zählt man ${heads} Köpfe und ${legs} Beine.`,
          expression: `H + S = ${heads}   |   2H + 4S = ${legs}`,
          prompt: 'Wie viele Schafe sind es?',
          correctLabel: `${sheep} Schafe`,
          wrongLabels: numericDistractors(sheep, [hens, sheep + 2, sheep - 2], 'Schafe', 0),
          hint: 'Verdopple die erste Gleichung (2H + 2S) und ziehe sie von der zweiten ab.',
          explain: `2S = ${legs} − ${2 * heads} = ${legs - 2 * heads} → S = ${sheep} Schafe (und ${hens} Hühner).`,
          tag: 'Alltag',
          archetype: 'lgs-story',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: sheep},
        });
      }
      const p1 = rng.int(3, 6);
      const p2 = p1 + rng.int(2, 4);
      const kids = rng.int(2, 8);
      const adults = rng.int(2, 7);
      const totalPeople = kids + adults;
      const totalCost = kids * p1 + adults * p2;
      return buildRichQuestion({
        story: `Eine Gruppe mit ${totalPeople} Personen geht ins Kino. Kinder zahlen ${p1} €, Erwachsene ${p2} €. Insgesamt werden ${totalCost} € bezahlt.`,
        expression: `K + E = ${totalPeople}   |   ${p1}K + ${p2}E = ${totalCost}`,
        prompt: 'Wie viele Erwachsene sind in der Gruppe?',
        correctLabel: `${adults}`,
        wrongLabels: numericDistractors(adults, [kids, adults + 1, adults - 1], '', 0),
        hint: `Multipliziere die erste Gleichung mit ${p1} und subtrahiere von der zweiten.`,
        explain: `(${p2 - p1})E = ${totalCost} − ${p1 * totalPeople} = ${totalCost - p1 * totalPeople} → E = ${adults}.`,
        tag: 'Alltag',
        archetype: 'lgs-story',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: adults},
      });
    },
  },
];

const quadFunctionFactories: ArchetypeFactory[] = [
  {
    archetype: 'quad-eval',
    build: (rng, d) => {
      const a = d === 'leicht' ? 1 : nonZeroInt(rng, -2, 3);
      const c = rng.int(-6, 9);
      const x = nonZeroInt(rng, d === 'leicht' ? 1 : -5, 6);
      const y = a * x * x + c;
      const aStr = a === 1 ? '' : a === -1 ? '−' : `${a}`;
      return buildRichQuestion({
        expression: `f(x) = ${aStr}x²${fmtSigned(c)}   für   x = ${x}`,
        prompt: 'Berechne den Funktionswert f(x).',
        correctLabel: fmtDe(y, 0),
        wrongLabels: numericDistractors(y, [a * 2 * x + c, -a * x * x + c, a * x * x - c], '', 0, true),
        hint: 'Potenz zuerst berechnen! Beachte: (−x)² ist positiv.',
        explain: `f(${x}) = ${a === 1 ? '' : `${a} · `}(${x})²${fmtSigned(c)} = ${a * x * x}${fmtSigned(c)} = ${y}.`,
        tag: 'Rechnen',
        archetype: 'quad-eval',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: y, quickKeys: ['-']},
      });
    },
  },
  {
    archetype: 'quad-vertex',
    build: (rng, d) => {
      const a = d === 'leicht' ? 1 : rng.pick([-2, -1, 1, 2, 3]);
      const dx = nonZeroInt(rng, -6, 6);
      const dy = rng.int(-7, 8);
      const aStr = a === 1 ? '' : a === -1 ? '−' : `${a}`;
      const inner = dx > 0 ? `x − ${dx}` : `x + ${Math.abs(dx)}`;
      const correct = `S(${dx} | ${dy})`;
      return buildRichQuestion({
        expression: `f(x) = ${aStr}(${inner})²${fmtSigned(dy)}`,
        prompt: 'Lies den Scheitelpunkt S der Parabel ab.',
        correctLabel: correct,
        wrongLabels: makeUniqueDistractors(
          correct,
          [`S(${-dx} | ${dy})`, `S(${dx} | ${-dy})`, `S(${-dx} | ${-dy})`, `S(${dy} | ${dx})`],
          (k) => `S(${dx + k} | ${dy})`,
        ),
        hint: 'In f(x) = a(x − d)² + e dreht sich das Vorzeichen in der Klammer um!',
        explain: `Aus (${inner})² folgt d = ${dx}, und e = ${dy}. Scheitelpunkt: ${correct}.`,
        tag: 'Grafik',
        archetype: 'quad-vertex',
        difficulty: d,
        rng,
        forceChoice: true,
      });
    },
  },
  {
    archetype: 'quad-zeros',
    build: (rng, d) => {
      if (d === 'schwer' && rng.chance(0.5)) {
        const x1 = nonZeroInt(rng, -5, 5);
        let x2 = nonZeroInt(rng, -5, 5);
        if (x2 === x1) x2 = x1 + 2;
        const lo = Math.min(x1, x2);
        const hi = Math.max(x1, x2);
        const f1 = x1 > 0 ? `x − ${x1}` : `x + ${Math.abs(x1)}`;
        const f2 = x2 > 0 ? `x − ${x2}` : `x + ${Math.abs(x2)}`;
        const correct = `x₁ = ${lo}, x₂ = ${hi}`;
        return buildRichQuestion({
          expression: `f(x) = (${f1})(${f2})`,
          prompt: 'Bestimme beide Nullstellen der Parabel.',
          correctLabel: correct,
          wrongLabels: makeUniqueDistractors(
            correct,
            [`x₁ = ${-hi}, x₂ = ${-lo}`, `x₁ = ${lo}, x₂ = ${-hi}`, `x₁ = 0, x₂ = ${lo + hi}`],
            (k) => `x₁ = ${lo + k}, x₂ = ${hi}`,
          ),
          hint: 'Ein Produkt ist 0, wenn mindestens ein Faktor 0 ist.',
          explain: `${f1} = 0 → x = ${x1} und ${f2} = 0 → x = ${x2}.`,
          tag: 'Konzept',
          archetype: 'quad-zeros',
          difficulty: d,
          rng,
          forceChoice: true,
        });
      }
      const k = rng.int(2, d === 'leicht' ? 7 : 12);
      const correct = `x₁ = −${k}, x₂ = ${k}`;
      return buildRichQuestion({
        expression: `f(x) = x² − ${k * k}`,
        prompt: 'Welche Nullstellen hat die Parabel?',
        correctLabel: correct,
        wrongLabels: [`nur x = ${k}`, `x₁ = 0, x₂ = ${k * k}`, `keine Nullstellen`],
        hint: 'Setze f(x) = 0 und ziehe die Wurzel (positiv und negativ!).',
        explain: `x² = ${k * k} hat die Lösungen x = −${k} und x = +${k}.`,
        tag: 'Umkehraufgabe',
        archetype: 'quad-zeros',
        difficulty: d,
        rng,
        forceChoice: true,
      });
    },
  },
  {
    archetype: 'quad-opening',
    build: (rng, d) => {
      const a = rng.pick([-3, -2, -0.5, 0.5, 2, 3]);
      const c = rng.int(-5, 5);
      const dir = a > 0 ? 'nach oben' : 'nach unten';
      const shape = Math.abs(a) > 1 ? 'gestreckt (schmaler)' : 'gestaucht (breiter)';
      const correct = `${dir} geöffnet, ${shape}`;
      return buildRichQuestion({
        expression: `f(x) = ${fmtDe(a)}x²${fmtSigned(c)}`,
        prompt: 'Wie ist diese Parabel im Vergleich zur Normalparabel geformt?',
        correctLabel: correct,
        wrongLabels: [
          `${a > 0 ? 'nach unten' : 'nach oben'} geöffnet, ${shape}`,
          `${dir} geöffnet, ${Math.abs(a) > 1 ? 'gestaucht (breiter)' : 'gestreckt (schmaler)'}`,
          `${a > 0 ? 'nach unten' : 'nach oben'} geöffnet, unverschobene Normalparabel`,
        ],
        hint: 'Das Vorzeichen von a bestimmt die Öffnung, |a| > 1 streckt, |a| < 1 staucht.',
        explain: `a = ${fmtDe(a)} ist ${a > 0 ? 'positiv' : 'negativ'} (${dir}) und |a| = ${fmtDe(Math.abs(a))} (${shape}).`,
        tag: 'Konzept',
        archetype: 'quad-opening',
        difficulty: d,
        rng,
        forceChoice: true,
      });
    },
  },
  {
    archetype: 'quad-shift',
    build: (rng, d) => {
      const horiz = nonZeroInt(rng, -5, 5);
      const vert = nonZeroInt(rng, -6, 6);
      const hText = horiz > 0 ? `${horiz} nach rechts` : `${Math.abs(horiz)} nach links`;
      const vText = vert > 0 ? `${vert} nach oben` : `${Math.abs(vert)} nach unten`;
      const inner = horiz > 0 ? `x − ${horiz}` : `x + ${Math.abs(horiz)}`;
      const wrongInner = horiz > 0 ? `x + ${horiz}` : `x − ${Math.abs(horiz)}`;
      const correct = `f(x) = (${inner})²${fmtSigned(vert)}`;
      return buildRichQuestion({
        expression: `Normalparabel: ${hText}, ${vText}`,
        prompt: 'Welche Gleichung entsteht durch diese Verschiebung?',
        correctLabel: correct,
        wrongLabels: [
          `f(x) = (${wrongInner})²${fmtSigned(vert)}`,
          `f(x) = (${inner})²${fmtSigned(-vert)}`,
          `f(x) = x²${fmtSigned(horiz)}${fmtSigned(vert)}`,
        ],
        hint: 'Rechtsverschiebung heißt (x − d)², Linksverschiebung (x + d)².',
        explain: `${hText} → (${inner})², ${vText} → ${fmtSigned(vert).trim()}.`,
        tag: 'Grafik',
        archetype: 'quad-shift',
        difficulty: d,
        rng,
        forceChoice: true,
      });
    },
  },
];

// ===========================================================================
// 2. GRÖSSEN
// ===========================================================================

const groessenConvertFactories: ArchetypeFactory[] = [
  {
    archetype: 'size-length',
    build: (rng, d) => {
      const pairs = [
        {from: 'm', to: 'cm', factor: 100, val: d === 'leicht' ? rng.int(2, 18) : rng.int(12, 95) / 10},
        {from: 'cm', to: 'mm', factor: 10, val: d === 'leicht' ? rng.int(3, 45) : rng.int(15, 240) / 10},
        {from: 'km', to: 'm', factor: 1000, val: d === 'leicht' ? rng.int(2, 12) : rng.int(12, 85) / 10},
        {from: 'dm', to: 'cm', factor: 10, val: rng.int(4, 38)},
        {from: 'cm', to: 'm', factor: 0.01, val: rng.int(15, 95) * 10},
      ];
      const p = rng.pick(pairs);
      const ans = Number((p.val * p.factor).toFixed(2));
      return buildRichQuestion({
        expression: `${fmtDe(p.val)} ${p.from} = ? ${p.to}`,
        prompt: `Wandle in ${p.to} um.`,
        correctLabel: fmtUnit(ans, p.to),
        wrongLabels: numericDistractors(ans, [ans * 10, ans / 10, ans * 100], p.to),
        hint: `Umrechnungszahl zwischen ${p.from} und ${p.to} beachten (10, 100 oder 1 000).`,
        explain: `${fmtDe(p.val)} ${p.from} = ${fmtUnit(ans, p.to)}.`,
        tag: 'Einheiten',
        archetype: 'size-length',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: ans, unit: p.to, quickKeys: [',']},
      });
    },
  },
  {
    archetype: 'size-mass',
    build: (rng, d) => {
      const pairs = [
        {from: 'kg', to: 'g', factor: 1000, val: d === 'leicht' ? rng.int(2, 9) : rng.int(12, 75) / 10},
        {from: 't', to: 'kg', factor: 1000, val: d === 'leicht' ? rng.int(2, 11) : rng.int(15, 68) / 10},
        {from: 'g', to: 'kg', factor: 0.001, val: rng.int(5, 85) * 100},
      ];
      const p = rng.pick(pairs);
      const ans = Number((p.val * p.factor).toFixed(2));
      return buildRichQuestion({
        expression: `${fmtDe(p.val)} ${p.from} = ? ${p.to}`,
        prompt: `Rechne das Gewicht in ${p.to} um.`,
        correctLabel: fmtUnit(ans, p.to),
        wrongLabels: numericDistractors(ans, [ans * 10, ans / 10, ans / 100], p.to),
        hint: 'Bei Gewichten ist die Umrechnungszahl immer 1 000 (1 t = 1 000 kg, 1 kg = 1 000 g).',
        explain: `${fmtDe(p.val)} ${p.from} = ${fmtUnit(ans, p.to)}.`,
        tag: 'Einheiten',
        archetype: 'size-mass',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: ans, unit: p.to, quickKeys: [',']},
      });
    },
  },
  {
    archetype: 'size-time',
    build: (rng, d) => {
      const mode = rng.pick(['h2min', 'min2s', 'mixed'] as const);
      if (mode === 'h2min') {
        const h = d === 'leicht' ? rng.int(2, 6) : rng.pick([1.5, 2.5, 3.5, 1.25, 2.25, 0.75]);
        const ans = Math.round(h * 60);
        return buildRichQuestion({
          expression: `${fmtDe(h)} h = ? min`,
          prompt: 'Wandle die Zeitspanne in Minuten um.',
          correctLabel: `${ans} min`,
          wrongLabels: numericDistractors(ans, [Math.round(h * 100), ans + 15, ans - 15], 'min', 0),
          hint: 'Eine Stunde hat 60 Minuten (nicht 100!).',
          explain: `${fmtDe(h)} · 60 = ${ans} min.`,
          tag: 'Einheiten',
          archetype: 'size-time',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: ans, unit: 'min'},
        });
      }
      if (mode === 'min2s') {
        const m = rng.int(2, d === 'leicht' ? 6 : 12);
        const ans = m * 60;
        return buildRichQuestion({
          expression: `${m} min = ? s`,
          prompt: 'Wandle in Sekunden um.',
          correctLabel: `${ans} s`,
          wrongLabels: numericDistractors(ans, [m * 100, ans + 30, ans - 60], 's', 0),
          hint: '1 Minute = 60 Sekunden.',
          explain: `${m} · 60 = ${ans} s.`,
          tag: 'Einheiten',
          archetype: 'size-time',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: ans, unit: 's'},
        });
      }
      const h = rng.int(1, 4);
      const extra = rng.pick([10, 15, 20, 25, 35, 45, 50]);
      const ans = h * 60 + extra;
      return buildRichQuestion({
        expression: `${h} h ${extra} min = ? min`,
        prompt: 'Gib die Gesamtzeit in Minuten an.',
        correctLabel: `${ans} min`,
        wrongLabels: numericDistractors(ans, [h * 100 + extra, ans + 20, ans - 15], 'min', 0),
        hint: 'Rechne zuerst die Stunden mal 60 und addiere die Minuten.',
        explain: `${h} · 60 + ${extra} = ${h * 60} + ${extra} = ${ans} min.`,
        tag: 'Einheiten',
        archetype: 'size-time',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: ans, unit: 'min'},
      });
    },
  },
  {
    archetype: 'size-volume-money',
    build: (rng, d) => {
      if (rng.chance(0.55)) {
        const liters = d === 'leicht' ? rng.int(2, 9) : rng.pick([0.25, 0.5, 0.75, 1.25, 1.5, 2.4, 3.75]);
        const ml = Math.round(liters * 1000);
        return buildRichQuestion({
          expression: `${fmtDe(liters)} l = ? ml`,
          prompt: 'Wandle die Flüssigkeitsmenge in Milliliter um.',
          correctLabel: `${ml} ml`,
          wrongLabels: numericDistractors(ml, [Math.round(liters * 100), ml + 250, Math.max(50, ml - 250)], 'ml', 0),
          hint: '1 Liter = 1 000 Milliliter.',
          explain: `${fmtDe(liters)} · 1 000 = ${ml} ml.`,
          tag: 'Einheiten',
          archetype: 'size-volume-money',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: ml, unit: 'ml'},
        });
      }
      const eur = rng.int(1, 18);
      const ct = rng.pick([5, 10, 20, 25, 49, 50, 75, 89, 95]);
      const totalCt = eur * 100 + ct;
      return buildRichQuestion({
        expression: `${eur} € ${ct} ct = ? ct`,
        prompt: 'Gib den Geldbetrag in Cent an.',
        correctLabel: `${totalCt} ct`,
        wrongLabels: numericDistractors(totalCt, [eur * 10 + ct, totalCt + 100, totalCt - 10], 'ct', 0),
        hint: '1 Euro = 100 Cent.',
        explain: `${eur} · 100 + ${ct} = ${totalCt} ct.`,
        tag: 'Alltag',
        archetype: 'size-volume-money',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: totalCt, unit: 'ct'},
      });
    },
  },
  {
    archetype: 'size-area',
    build: (rng, d) => {
      const m2 = rng.int(2, d === 'leicht' ? 9 : 24);
      const toDm = rng.chance(0.6);
      const ans = toDm ? m2 * 100 : m2 * 100;
      const fromU = toDm ? 'm²' : 'dm²';
      const toU = toDm ? 'dm²' : 'cm²';
      return buildRichQuestion({
        expression: `${m2} ${fromU} = ? ${toU}`,
        prompt: 'Wandle die Flächeneinheit um.',
        correctLabel: `${ans} ${toU}`,
        wrongLabels: numericDistractors(ans, [m2 * 10, m2 * 1000, ans + 50], toU, 0),
        hint: 'Bei Flächen ist die Umrechnungszahl immer 100 (10 · 10).',
        explain: `1 ${fromU} = 100 ${toU} → ${m2} · 100 = ${ans} ${toU}.`,
        tag: 'Einheiten',
        archetype: 'size-area',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: ans, unit: toU},
      });
    },
  },
];

const groessenAddFactories: ArchetypeFactory[] = [
  {
    archetype: 'gadd-len',
    build: (rng, d) => {
      const m = rng.int(1, d === 'leicht' ? 8 : 18);
      const cm = rng.pick([15, 25, 30, 45, 50, 65, 75, 80, 90, 120, 145]);
      const ans = m * 100 + cm;
      return buildRichQuestion({
        expression: `${m} m + ${cm} cm`,
        prompt: 'Addiere und gib das Ergebnis in cm an.',
        correctLabel: `${ans} cm`,
        wrongLabels: numericDistractors(ans, [m * 10 + cm, m + cm, ans + 100], 'cm', 0),
        hint: 'Wandle zuerst Meter in Zentimeter um (1 m = 100 cm).',
        explain: `${m * 100} cm + ${cm} cm = ${ans} cm.`,
        tag: 'Einheiten',
        archetype: 'gadd-len',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: ans, unit: 'cm'},
      });
    },
  },
  {
    archetype: 'gadd-mass',
    build: (rng, d) => {
      const kg = rng.int(1, d === 'leicht' ? 6 : 14);
      const g = rng.pick([150, 200, 250, 350, 400, 500, 650, 750, 850, 1250]);
      const ans = kg * 1000 + g;
      return buildRichQuestion({
        expression: `${kg} kg + ${g} g`,
        prompt: 'Gib das Gesamtgewicht in Gramm an.',
        correctLabel: `${ans} g`,
        wrongLabels: numericDistractors(ans, [kg * 100 + g, ans + 500, Math.max(100, ans - 200)], 'g', 0),
        hint: '1 kg = 1 000 g.',
        explain: `${kg * 1000} g + ${g} g = ${ans} g.`,
        tag: 'Einheiten',
        archetype: 'gadd-mass',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: ans, unit: 'g'},
      });
    },
  },
  {
    archetype: 'gadd-time',
    build: (rng, d) => {
      const h = rng.int(1, 4);
      const m1 = rng.pick([10, 15, 20, 25, 30, 40, 45]);
      const m2 = rng.pick([15, 20, 25, 35, 45, 50]);
      const ans = h * 60 + m1 + m2;
      return buildRichQuestion({
        expression: `${h} h ${m1} min + ${m2} min`,
        prompt: 'Wie viele Minuten sind das insgesamt?',
        correctLabel: `${ans} min`,
        wrongLabels: numericDistractors(ans, [h * 100 + m1 + m2, ans + 10, ans - 15], 'min', 0),
        hint: 'Wandle die Stunden in Minuten um (· 60) und addiere alles.',
        explain: `${h * 60} + ${m1} + ${m2} = ${ans} min.`,
        tag: 'Alltag',
        archetype: 'gadd-time',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: ans, unit: 'min'},
      });
    },
  },
  {
    archetype: 'gadd-liquid',
    build: (rng, d) => {
      const l = rng.int(1, 5);
      const ml = rng.pick([200, 250, 330, 400, 500, 650, 750, 800]);
      const ans = l * 1000 + ml;
      return buildRichQuestion({
        story: `In einem Krug sind ${l} l Wasser. Es werden noch ${ml} ml Saft dazugegossen.`,
        expression: `${l} l + ${ml} ml`,
        prompt: 'Wie viel Milliliter sind jetzt im Krug?',
        correctLabel: `${ans} ml`,
        wrongLabels: numericDistractors(ans, [l * 100 + ml, ans + 250, ans - 200], 'ml', 0),
        hint: '1 Liter = 1 000 ml.',
        explain: `${l * 1000} ml + ${ml} ml = ${ans} ml.`,
        tag: 'Alltag',
        archetype: 'gadd-liquid',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: ans, unit: 'ml'},
      });
    },
  },
  {
    archetype: 'gadd-money',
    build: (rng, d) => {
      const e1 = rng.int(2, 15);
      const c1 = rng.pick([20, 35, 45, 50, 65, 75, 80, 95]);
      const c2 = rng.pick([40, 55, 65, 85, 120, 150, 240]);
      const ans = Number((e1 + (c1 + c2) / 100).toFixed(2));
      return buildRichQuestion({
        expression: `${fmtDe(e1 + c1 / 100)} € + ${c2} ct`,
        prompt: 'Addiere beide Beträge und gib das Ergebnis in Euro an.',
        correctLabel: fmtUnit(ans, '€'),
        wrongLabels: numericDistractors(ans, [ans + 0.5, ans - 0.5, ans + 1], '€'),
        hint: 'Wandle Cent in Euro um (: 100) und addiere.',
        explain: `${fmtDe(e1 + c1 / 100)} € + ${fmtDe(c2 / 100)} € = ${fmtUnit(ans, '€')}.`,
        tag: 'Alltag',
        archetype: 'gadd-money',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: ans, unit: '€', quickKeys: [',']},
      });
    },
  },
];

const groessenSubFactories: ArchetypeFactory[] = [
  {
    archetype: 'gsub-len',
    build: (rng, d) => {
      const m = rng.int(2, d === 'leicht' ? 8 : 16);
      const cm = rng.pick([25, 35, 45, 60, 75, 85, 120, 145, 165]);
      const ans = m * 100 - cm;
      return buildRichQuestion({
        expression: `${m} m − ${cm} cm`,
        prompt: 'Berechne das Ergebnis in cm.',
        correctLabel: `${ans} cm`,
        wrongLabels: numericDistractors(ans, [m * 100 + cm, ans + 25, ans - 25], 'cm', 0),
        hint: 'Wandle Meter zuerst in Zentimeter um.',
        explain: `${m * 100} cm − ${cm} cm = ${ans} cm.`,
        tag: 'Einheiten',
        archetype: 'gsub-len',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: ans, unit: 'cm'},
      });
    },
  },
  {
    archetype: 'gsub-mass',
    build: (rng, d) => {
      const kg = rng.int(2, 9);
      const g = rng.pick([250, 350, 400, 600, 750, 850, 1250]);
      const ans = kg * 1000 - g;
      return buildRichQuestion({
        expression: `${kg} kg − ${g} g`,
        prompt: 'Berechne das Restgewicht in Gramm.',
        correctLabel: `${ans} g`,
        wrongLabels: numericDistractors(ans, [kg * 1000 + g, ans + 200, ans - 250], 'g', 0),
        hint: '1 kg = 1 000 g.',
        explain: `${kg * 1000} g − ${g} g = ${ans} g.`,
        tag: 'Einheiten',
        archetype: 'gsub-mass',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: ans, unit: 'g'},
      });
    },
  },
  {
    archetype: 'gsub-time',
    build: (rng, d) => {
      const h = rng.int(2, 5);
      const sub = rng.pick([15, 20, 25, 35, 40, 45, 50, 75]);
      const ans = h * 60 - sub;
      return buildRichQuestion({
        expression: `${h} h − ${sub} min`,
        prompt: 'Wie viele Minuten bleiben übrig?',
        correctLabel: `${ans} min`,
        wrongLabels: numericDistractors(ans, [h * 100 - sub, ans + 15, ans - 20], 'min', 0),
        hint: 'Rechne erst die Stunden in Minuten um (· 60).',
        explain: `${h * 60} min − ${sub} min = ${ans} min.`,
        tag: 'Alltag',
        archetype: 'gsub-time',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: ans, unit: 'min'},
      });
    },
  },
  {
    archetype: 'gsub-money',
    build: (rng, d) => {
      const paid = rng.pick([5, 10, 20, 50]);
      const costEur = rng.int(1, paid - 1);
      const costCt = rng.pick([15, 25, 30, 45, 50, 65, 75, 85, 95]);
      const cost = costEur + costCt / 100;
      const change = Number((paid - cost).toFixed(2));
      return buildRichQuestion({
        story: `Du kaufst für ${fmtDe(cost)} € ein und bezahlst mit einem ${paid}-€-Schein.`,
        expression: `${paid} € − ${fmtDe(cost)} €`,
        prompt: 'Wie viel Rückgeld bekommst du?',
        correctLabel: fmtUnit(change, '€'),
        wrongLabels: numericDistractors(change, [change + 1, Math.max(0.1, change - 1), change + 0.2], '€'),
        hint: 'Ergänze zuerst die Cent bis zum nächsten vollen Euro, dann bis zum Schein.',
        explain: `${paid} € − ${fmtDe(cost)} € = ${fmtUnit(change, '€')}.`,
        tag: 'Alltag',
        archetype: 'gsub-money',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: change, unit: '€', quickKeys: [',']},
      });
    },
  },
  {
    archetype: 'gsub-liquid',
    build: (rng, d) => {
      const l = rng.int(2, 6);
      const ml = rng.pick([250, 350, 450, 600, 750, 850, 1200]);
      const ans = l * 1000 - ml;
      return buildRichQuestion({
        expression: `${l} l − ${ml} ml`,
        prompt: 'Gib die verbleibende Menge in Millilitern an.',
        correctLabel: `${ans} ml`,
        wrongLabels: numericDistractors(ans, [l * 1000 + ml, ans + 150, ans - 250], 'ml', 0),
        hint: '1 Liter = 1 000 ml.',
        explain: `${l * 1000} ml − ${ml} ml = ${ans} ml.`,
        tag: 'Einheiten',
        archetype: 'gsub-liquid',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: ans, unit: 'ml'},
      });
    },
  },
];

// ===========================================================================
// 3. KOPFRECHNEN & SCHRIFTLICHES RECHNEN
// ===========================================================================

function kopfAddFactories(): ArchetypeFactory[] {
  return [
    {
      archetype: 'kadd-direct',
      build: (rng, d) => {
        const a = scaleInt(d, rng, [14, 48, 165], [69, 289, 895]);
        const b = scaleInt(d, rng, [12, 37, 134], [58, 245, 768]);
        const ans = a + b;
        return buildRichQuestion({
          expression: `${a} + ${b}`,
          prompt: 'Berechne im Kopf.',
          correctLabel: `${ans}`,
          wrongLabels: numericDistractors(ans, [ans + 10, ans - 10, ans + 1, ans - 2], '', 0),
          hint: 'Zerlege die zweite Zahl in Hunderter, Zehner und Einer.',
          explain: `${a} + ${b} = ${ans}.`,
          tag: 'Rechnen',
          archetype: 'kadd-direct',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: ans},
        });
      },
    },
    {
      archetype: 'kadd-missing',
      build: (rng, d) => {
        const a = scaleInt(d, rng, [15, 45, 135], [55, 195, 580]);
        const x = scaleInt(d, rng, [11, 28, 85], [45, 160, 420]);
        const sum = a + x;
        return buildRichQuestion({
          expression: `${a} + ? = ${sum}`,
          prompt: 'Welche Zahl fehlt?',
          correctLabel: `${x}`,
          wrongLabels: numericDistractors(x, [x + 10, Math.max(1, x - 10), x + 2], '', 0),
          hint: `Ergänze von ${a} bis ${sum} (Umkehraufgabe: ${sum} − ${a}).`,
          explain: `${sum} − ${a} = ${x}.`,
          tag: 'Umkehraufgabe',
          archetype: 'kadd-missing',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: x},
        });
      },
    },
    {
      archetype: 'kadd-three',
      build: (rng, d) => {
        const pairBase = rng.pick(d === 'leicht' ? [50, 100] : [100, 200, 300]);
        const a = rng.int(12, pairBase - 12);
        const c = pairBase - a;
        const b = scaleInt(d, rng, [13, 27, 64], [48, 95, 240]);
        const ans = a + b + c;
        return buildRichQuestion({
          expression: `${a} + ${b} + ${c}`,
          prompt: 'Rechne geschickt durch Vertauschen!',
          correctLabel: `${ans}`,
          wrongLabels: numericDistractors(ans, [ans + 10, ans - 10, ans + 20], '', 0),
          hint: `Fasse zuerst ${a} und ${c} zusammen – das ergibt eine runde Zahl!`,
          explain: `(${a} + ${c}) + ${b} = ${pairBase} + ${b} = ${ans}.`,
          tag: 'Rechnen',
          archetype: 'kadd-three',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: ans},
        });
      },
    },
    {
      archetype: 'kadd-story',
      build: (rng, d) => {
        const a = scaleInt(d, rng, [24, 85, 240], [75, 260, 780]);
        const b = scaleInt(d, rng, [18, 65, 190], [65, 240, 690]);
        const ans = a + b;
        const ctx = rng.pick([
          `Am Vormittag besuchen ${a} Gäste das Schwimmbad, am Nachmittag kommen ${b} dazu.`,
          `In einer Kiste liegen ${a} Äpfel, in der zweiten ${b} Äpfel.`,
          `Ein Zug fährt zuerst ${a} km und nach dem Halt weitere ${b} km.`,
        ]);
        return buildRichQuestion({
          story: ctx,
          expression: `${a} + ${b}`,
          prompt: 'Wie viel ist es insgesamt?',
          correctLabel: `${ans}`,
          wrongLabels: numericDistractors(ans, [ans + 10, ans - 10, Math.abs(a - b)], '', 0),
          hint: 'Addiere beide Zahlen stellenweise.',
          explain: `${a} + ${b} = ${ans}.`,
          tag: 'Alltag',
          archetype: 'kadd-story',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: ans},
        });
      },
    },
  ];
}

function kopfSubFactories(): ArchetypeFactory[] {
  return [
    {
      archetype: 'ksub-direct',
      build: (rng, d) => {
        const ans = scaleInt(d, rng, [12, 35, 125], [68, 245, 780]);
        const b = scaleInt(d, rng, [11, 29, 98], [55, 195, 560]);
        const a = ans + b;
        return buildRichQuestion({
          expression: `${a} − ${b}`,
          prompt: 'Berechne die Differenz im Kopf.',
          correctLabel: `${ans}`,
          wrongLabels: numericDistractors(ans, [ans + 10, ans - 10, ans + 2, ans - 2], '', 0),
          hint: 'Ziehe zuerst die Zehner/Hunderter ab und danach die Einer.',
          explain: `${a} − ${b} = ${ans}.`,
          tag: 'Rechnen',
          archetype: 'ksub-direct',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: ans},
        });
      },
    },
    {
      archetype: 'ksub-missing',
      build: (rng, d) => {
        const x = scaleInt(d, rng, [25, 65, 180], [95, 290, 820]);
        const b = scaleInt(d, rng, [12, 28, 75], [48, 140, 390]);
        const diff = x - b;
        return buildRichQuestion({
          expression: `? − ${b} = ${diff}`,
          prompt: 'Welche Startzahl fehlt?',
          correctLabel: `${x}`,
          wrongLabels: numericDistractors(x, [Math.abs(diff - b), x + 10, x - 10], '', 0),
          hint: 'Nutze die Umkehraufgabe: Differenz + Subtrahend.',
          explain: `${diff} + ${b} = ${x}.`,
          tag: 'Umkehraufgabe',
          archetype: 'ksub-missing',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: x},
        });
      },
    },
    {
      archetype: 'ksub-chain',
      build: (rng, d) => {
        const b = scaleInt(d, rng, [12, 24, 55], [35, 75, 180]);
        const c = scaleInt(d, rng, [10, 18, 45], [30, 65, 160]);
        const ans = scaleInt(d, rng, [15, 30, 80], [60, 150, 420]);
        const a = ans + b + c;
        return buildRichQuestion({
          expression: `${a} − ${b} − ${c}`,
          prompt: 'Berechne schrittweise.',
          correctLabel: `${ans}`,
          wrongLabels: numericDistractors(ans, [a - b + c, ans + 10, ans - 10], '', 0),
          hint: `Du kannst zuerst ${b} + ${c} = ${b + c} zusammenrechnen und dann abziehen.`,
          explain: `${a} − (${b} + ${c}) = ${a} − ${b + c} = ${ans}.`,
          tag: 'Rechnen',
          archetype: 'ksub-chain',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: ans},
        });
      },
    },
    {
      archetype: 'ksub-story',
      build: (rng, d) => {
        const total = scaleInt(d, rng, [60, 180, 450], [150, 480, 990]);
        const gone = scaleInt(d, rng, [18, 55, 140], [total - 10, total - 25, total - 60]);
        const ans = total - gone;
        return buildRichQuestion({
          story: `Ein Buch hat ${total} Seiten. Mira hat bereits ${gone} Seiten gelesen.`,
          expression: `${total} − ${gone}`,
          prompt: 'Wie viele Seiten bleiben noch übrig?',
          correctLabel: `${ans} Seiten`,
          wrongLabels: numericDistractors(ans, [ans + 10, ans - 10, ans + 2], 'Seiten', 0),
          hint: `Ergänze von ${gone} bis ${total}.`,
          explain: `${total} − ${gone} = ${ans} Seiten.`,
          tag: 'Alltag',
          archetype: 'ksub-story',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: ans},
        });
      },
    },
  ];
}

function kopfMulFactories(isReihe: boolean): ArchetypeFactory[] {
  return [
    {
      archetype: 'kmul-direct',
      build: (rng, d) => {
        const x = isReihe
          ? scaleInt(d, rng, [2, 6, 11], [10, 15, 20])
          : scaleInt(d, rng, [3, 7, 12], [11, 18, 28]);
        const y = scaleInt(d, rng, [2, 4, 6], [9, 12, 16]);
        const ans = x * y;
        return buildRichQuestion({
          expression: `${x} · ${y}`,
          prompt: 'Berechne das Produkt.',
          correctLabel: `${ans}`,
          wrongLabels: numericDistractors(ans, [ans + x, ans - x, ans + y, ans - y], '', 0),
          hint: x > 10 ? `Zerlege ${x} in 10 + ${x - 10} und multipliziere einzeln.` : 'Nutze die Einmaleinsreihe.',
          explain: `${x} · ${y} = ${ans}.`,
          tag: 'Rechnen',
          archetype: 'kmul-direct',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: ans},
        });
      },
    },
    {
      archetype: 'kmul-missing',
      build: (rng, d) => {
        const a = scaleInt(d, rng, [3, 6, 9], [9, 14, 19]);
        const x = scaleInt(d, rng, [3, 5, 6], [9, 13, 18]);
        const prod = a * x;
        return buildRichQuestion({
          expression: `${a} · ? = ${prod}`,
          prompt: 'Welcher Faktor fehlt?',
          correctLabel: `${x}`,
          wrongLabels: numericDistractors(x, [x + 1, x - 1, x + 2], '', 0),
          hint: `Teile ${prod} durch ${a}.`,
          explain: `${a} · ${x} = ${prod}.`,
          tag: 'Umkehraufgabe',
          archetype: 'kmul-missing',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: x},
        });
      },
    },
    {
      archetype: 'kmul-tens',
      build: (rng, d) => {
        const a = rng.int(2, d === 'leicht' ? 9 : 14);
        const b = rng.int(3, d === 'leicht' ? 8 : 12);
        const mult = d === 'schwer' ? rng.pick([10, 100]) : 10;
        const ans = a * mult * b;
        return buildRichQuestion({
          expression: `${a * mult} · ${b}`,
          prompt: 'Nutze den Nullen-Trick!',
          correctLabel: `${ans}`,
          wrongLabels: numericDistractors(ans, [a * b, ans * 10, ans + mult * b], '', 0),
          hint: `Rechne erst ${a} · ${b} und hänge dann die Nullen an.`,
          explain: `${a} · ${b} = ${a * b} → mit Nullen: ${ans}.`,
          tag: 'Rechnen',
          archetype: 'kmul-tens',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: ans},
        });
      },
    },
    {
      archetype: 'kmul-square',
      build: (rng, d) => {
        const n = scaleInt(d, rng, [4, 11, 14], [12, 17, 25]);
        const ans = n * n;
        return buildRichQuestion({
          expression: `${n} · ${n}`,
          prompt: 'Berechne die Quadratzahl.',
          correctLabel: `${ans}`,
          wrongLabels: numericDistractors(ans, [ans + n, ans - n, n * 2, ans + 10], '', 0),
          hint: `Denk an die Quadratzahl ${n}².`,
          explain: `${n} · ${n} = ${ans}.`,
          tag: 'Konzept',
          archetype: 'kmul-square',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: ans},
        });
      },
    },
  ];
}

function kopfDivFactories(): ArchetypeFactory[] {
  return [
    {
      archetype: 'kdiv-direct',
      build: (rng, d) => {
        const divisor = scaleInt(d, rng, [2, 4, 7], [9, 13, 19]);
        const q = scaleInt(d, rng, [3, 6, 9], [11, 18, 26]);
        const dividend = divisor * q;
        return buildRichQuestion({
          expression: `${dividend} ÷ ${divisor}`,
          prompt: 'Berechne den Quotienten.',
          correctLabel: `${q}`,
          wrongLabels: numericDistractors(q, [q + 1, q - 1, q + 2, q - 2], '', 0),
          hint: `Welche Zahl mal ${divisor} ergibt ${dividend}?`,
          explain: `${divisor} · ${q} = ${dividend}, also ${dividend} ÷ ${divisor} = ${q}.`,
          tag: 'Rechnen',
          archetype: 'kdiv-direct',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: q},
        });
      },
    },
    {
      archetype: 'kdiv-tens',
      build: (rng, d) => {
        const divisor = rng.int(3, d === 'leicht' ? 9 : 12);
        const q = rng.int(2, d === 'leicht' ? 9 : 15) * 10;
        const dividend = divisor * q;
        return buildRichQuestion({
          expression: `${dividend} ÷ ${divisor}`,
          prompt: 'Nutze die kleine Aufgabe!',
          correctLabel: `${q}`,
          wrongLabels: numericDistractors(q, [q / 10, q + 10, Math.max(10, q - 10)], '', 0),
          hint: `Rechne zuerst ${dividend / 10} ÷ ${divisor} und hänge eine 0 an.`,
          explain: `${dividend / 10} ÷ ${divisor} = ${q / 10} → ${q}.`,
          tag: 'Rechnen',
          archetype: 'kdiv-tens',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: q},
        });
      },
    },
    {
      archetype: 'kdiv-missing',
      build: (rng, d) => {
        const divisor = rng.int(3, d === 'leicht' ? 9 : 14);
        const q = rng.int(4, d === 'leicht' ? 10 : 18);
        const dividend = divisor * q;
        return buildRichQuestion({
          expression: `? ÷ ${divisor} = ${q}`,
          prompt: 'Welche Zahl steht vorne?',
          correctLabel: `${dividend}`,
          wrongLabels: numericDistractors(dividend, [dividend + divisor, dividend - divisor, divisor + q], '', 0),
          hint: 'Umkehraufgabe: Multipliziere Ergebnis und Divisor.',
          explain: `${q} · ${divisor} = ${dividend}.`,
          tag: 'Umkehraufgabe',
          archetype: 'kdiv-missing',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: dividend},
        });
      },
    },
    {
      archetype: 'kdiv-story',
      build: (rng, d) => {
        const groups = rng.int(3, d === 'leicht' ? 8 : 14);
        const each = rng.int(4, d === 'leicht' ? 12 : 22);
        const total = groups * each;
        return buildRichQuestion({
          story: `${total} Sticker werden gerecht auf ${groups} Kinder verteilt.`,
          expression: `${total} ÷ ${groups}`,
          prompt: 'Wie viele Sticker bekommt jedes Kind?',
          correctLabel: `${each} Sticker`,
          wrongLabels: numericDistractors(each, [each + 2, Math.max(1, each - 2), each + 1], 'Sticker', 0),
          hint: `Teile ${total} durch ${groups}.`,
          explain: `${total} ÷ ${groups} = ${each} Sticker pro Kind.`,
          tag: 'Alltag',
          archetype: 'kdiv-story',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: each},
        });
      },
    },
  ];
}

const knobeleienFactories: ArchetypeFactory[] = [
  {
    archetype: 'knob-arith-seq',
    build: (rng, d) => {
      const step = nonZeroInt(rng, d === 'leicht' ? 2 : -11, d === 'leicht' ? 9 : 13);
      const start = step < 0 ? rng.int(45, 95) : rng.int(2, 35);
      const seq = [0, 1, 2, 3].map((k) => start + k * step);
      const next = start + 4 * step;
      return buildRichQuestion({
        expression: `${seq.join(', ')}, ?`,
        prompt: 'Setze die Zahlenfolge logisch fort.',
        correctLabel: `${next}`,
        wrongLabels: numericDistractors(next, [next + step, next + 2, next - 2], '', 0, true),
        hint: 'Prüfe den Abstand zwischen zwei benachbarten Zahlen.',
        explain: `Jede Zahl ändert sich um ${step > 0 ? `+${step}` : step}. Also ${seq[3]} ${step > 0 ? `+ ${step}` : `− ${Math.abs(step)}`} = ${next}.`,
        tag: 'Konzept',
        archetype: 'knob-arith-seq',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: next, quickKeys: ['-']},
      });
    },
  },
  {
    archetype: 'knob-growing-seq',
    build: (rng, d) => {
      const start = rng.int(1, 15);
      const d0 = rng.int(1, 5);
      const inc = rng.int(1, d === 'leicht' ? 2 : 4);
      const s0 = start;
      const s1 = s0 + d0;
      const s2 = s1 + d0 + inc;
      const s3 = s2 + d0 + 2 * inc;
      const s4 = s3 + d0 + 3 * inc;
      return buildRichQuestion({
        expression: `${s0}, ${s1}, ${s2}, ${s3}, ?`,
        prompt: 'Welche Zahl kommt als Nächstes?',
        correctLabel: `${s4}`,
        wrongLabels: numericDistractors(s4, [s3 + d0 + 2 * inc, s4 + inc, s4 - 2], '', 0),
        hint: 'Schau dir die Unterschiede zwischen den Zahlen an – sie wachsen gleichmäßig!',
        explain: `Die Sprünge sind +${d0}, +${d0 + inc}, +${d0 + 2 * inc}, also als Nächstes +${d0 + 3 * inc}: ${s3} + ${d0 + 3 * inc} = ${s4}.`,
        tag: 'Konzept',
        archetype: 'knob-growing-seq',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: s4},
      });
    },
  },
  {
    archetype: 'knob-double-seq',
    build: (rng, d) => {
      const factor = rng.pick([2, 3]);
      const start = rng.int(1, factor === 2 ? 7 : 3);
      const seq = [0, 1, 2, 3].map((k) => start * factor ** k);
      const next = start * factor ** 4;
      return buildRichQuestion({
        expression: `${seq.join(', ')}, ?`,
        prompt: 'Finde die nächste Zahl der Folge.',
        correctLabel: `${next}`,
        wrongLabels: numericDistractors(next, [seq[3] + (seq[3] - seq[2]), next + start, next - seq[2]], '', 0),
        hint: 'Wird hier addiert oder multipliziert?',
        explain: `Jede Zahl wird mit ${factor} multipliziert: ${seq[3]} · ${factor} = ${next}.`,
        tag: 'Konzept',
        archetype: 'knob-double-seq',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: next},
      });
    },
  },
  {
    archetype: 'knob-riddle',
    build: (rng, d) => {
      const x = scaleInt(d, rng, [4, 8, 12], [15, 25, 45]);
      const mult = rng.int(2, d === 'leicht' ? 4 : 6);
      const add = rng.int(3, 25);
      const res = x * mult + add;
      return buildRichQuestion({
        story: `Ich denke mir eine Zahl. Wenn ich sie mit ${mult} multipliziere und dann ${add} addiere, erhalte ich ${res}.`,
        expression: `? · ${mult} + ${add} = ${res}`,
        prompt: 'Wie heißt meine Zahl?',
        correctLabel: `${x}`,
        wrongLabels: numericDistractors(x, [x + 2, Math.max(1, x - 2), Math.round((res + add) / mult)], '', 0),
        hint: 'Rechne genau rückwärts: erst abziehen, dann teilen!',
        explain: `(${res} − ${add}) ÷ ${mult} = ${res - add} ÷ ${mult} = ${x}.`,
        tag: 'Umkehraufgabe',
        archetype: 'knob-riddle',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: x},
      });
    },
  },
  {
    archetype: 'knob-pemdas',
    build: (rng, d) => {
      const a = rng.int(4, 24);
      const b = rng.int(2, 9);
      const c = rng.int(2, 9);
      const ans = a + b * c;
      const trap = (a + b) * c;
      return buildRichQuestion({
        expression: `${a} + ${b} · ${c}`,
        prompt: 'Beachte die Rechenregel!',
        correctLabel: `${ans}`,
        wrongLabels: numericDistractors(ans, [trap, a * b + c, ans + b], '', 0),
        hint: 'Punkt- vor Strichrechnung: Multiplikation zuerst!',
        explain: `${b} · ${c} = ${b * c}; danach ${a} + ${b * c} = ${ans}.`,
        tag: 'Fehlersuche',
        archetype: 'knob-pemdas',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: ans},
      });
    },
  },
];

const schriftlichFactories: ArchetypeFactory[] = [
  {
    archetype: 'schr-add',
    build: (rng, d) => {
      const a = scaleInt(d, rng, [245, 1340, 4850], [890, 4890, 18900]);
      const b = scaleInt(d, rng, [168, 1185, 3425], [790, 4250, 14900]);
      const ans = a + b;
      return buildRichQuestion({
        expression: `${a} + ${b}`,
        prompt: 'Berechne schriftlich (nutze gern den Schmierzettel).',
        correctLabel: `${ans}`,
        wrongLabels: numericDistractors(ans, [ans + 100, ans - 100, ans + 10, ans - 10], '', 0),
        hint: 'Schreibe Einer unter Einer und vergiss den Übertrag nicht.',
        explain: `${a} + ${b} = ${ans}.`,
        tag: 'Rechnen',
        archetype: 'schr-add',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: ans},
      });
    },
  },
  {
    archetype: 'schr-sub',
    build: (rng, d) => {
      const ans = scaleInt(d, rng, [145, 920, 2850], [680, 3900, 12500]);
      const b = scaleInt(d, rng, [138, 785, 1985], [640, 3450, 9850]);
      const a = ans + b;
      return buildRichQuestion({
        expression: `${a} − ${b}`,
        prompt: 'Subtrahiere schriftlich.',
        correctLabel: `${ans}`,
        wrongLabels: numericDistractors(ans, [ans + 100, ans - 100, ans + 10, ans - 10], '', 0),
        hint: 'Subtrahiere stellenweise von rechts nach links und achte aufs Entbündeln.',
        explain: `${a} − ${b} = ${ans}.`,
        tag: 'Rechnen',
        archetype: 'schr-sub',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: ans},
      });
    },
  },
  {
    archetype: 'schr-mul',
    build: (rng, d) => {
      const a = scaleInt(d, rng, [24, 124, 238], [89, 345, 645]);
      const b = scaleInt(d, rng, [4, 7, 13], [9, 16, 29]);
      const ans = a * b;
      return buildRichQuestion({
        expression: `${a} · ${b}`,
        prompt: 'Multipliziere schriftlich.',
        correctLabel: `${ans}`,
        wrongLabels: numericDistractors(ans, [ans + a, ans - a, ans + 100, ans - 10], '', 0),
        hint: 'Multipliziere erst mit jeder Ziffer des zweiten Faktors und addiere die Teilprodukte.',
        explain: `${a} · ${b} = ${ans}.`,
        tag: 'Rechnen',
        archetype: 'schr-mul',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: ans},
      });
    },
  },
  {
    archetype: 'schr-div',
    build: (rng, d) => {
      const divisor = scaleInt(d, rng, [3, 6, 9], [8, 12, 18]);
      const q = scaleInt(d, rng, [24, 48, 85], [89, 185, 325]);
      const dividend = divisor * q;
      return buildRichQuestion({
        expression: `${dividend} ÷ ${divisor}`,
        prompt: 'Dividiere schriftlich.',
        correctLabel: `${q}`,
        wrongLabels: numericDistractors(q, [q + 10, q - 10, q + 1, q - 2], '', 0),
        hint: 'Arbeite von links nach rechts und prüfe mit der Umkehraufgabe.',
        explain: `${q} · ${divisor} = ${dividend}, also ${dividend} ÷ ${divisor} = ${q}.`,
        tag: 'Rechnen',
        archetype: 'schr-div',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: q},
      });
    },
  },
  {
    archetype: 'schr-estimate',
    build: (rng, d) => {
      const a = rng.int(19, 89) * 10 + rng.pick([-2, -1, 1, 2]);
      const b = rng.int(3, 9);
      const roundedA = Math.round(a / 10) * 10;
      const est = roundedA * b;
      return buildRichQuestion({
        expression: `Überschlag: ${a} · ${b} ≈ ?`,
        prompt: 'Welcher Überschlag passt am besten?',
        correctLabel: `≈ ${est}`,
        wrongLabels: makeUniqueDistractors(
          `≈ ${est}`,
          [`≈ ${est * 10}`, `≈ ${Math.max(10, Math.round(est / 2))}`, `≈ ${est + roundedA * 2}`, `≈ ${est + 400}`],
          (k) => `≈ ${est + k * 250}`,
        ),
        hint: `Runde ${a} auf den nächsten Zehner (${roundedA}) und multipliziere mit ${b}.`,
        explain: `${roundedA} · ${b} = ${est} (exakt: ${a * b}).`,
        tag: 'Vergleich',
        archetype: 'schr-estimate',
        difficulty: d,
        rng,
        forceChoice: true,
      });
    },
  },
];

// ===========================================================================
// 4. POTENZ
// ===========================================================================

const potenzBasicFactories: ArchetypeFactory[] = [
  {
    archetype: 'pot-eval',
    build: (rng, d) => {
      const combos: Array<[number, number]> =
        d === 'leicht'
          ? [[2, 2], [2, 3], [2, 4], [2, 5], [3, 2], [3, 3], [4, 2], [5, 2], [6, 2], [7, 2], [8, 2], [9, 2]]
          : [[2, 5], [2, 6], [2, 7], [3, 3], [3, 4], [4, 3], [5, 3], [6, 3], [7, 3], [11, 2], [12, 2], [15, 2]];
      const [base, exp] = rng.pick(combos);
      const ans = base ** exp;
      return buildRichQuestion({
        expression: `${base}^${exp}`,
        prompt: 'Berechne den Potenzwert.',
        correctLabel: `${ans}`,
        wrongLabels: numericDistractors(ans, [base * exp, base ** (exp - 1), ans + base], '', 0),
        hint: `Multipliziere ${base} insgesamt ${exp}-mal mit sich selbst (nicht ${base} · ${exp}!).`,
        explain: `${Array(exp).fill(base).join(' · ')} = ${ans}.`,
        tag: 'Rechnen',
        archetype: 'pot-eval',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: ans},
      });
    },
  },
  {
    archetype: 'pot-find-exp',
    build: (rng, d) => {
      const base = rng.pick([2, 3, 4, 5]);
      const maxE = base === 2 ? 7 : base === 3 ? 4 : 3;
      const exp = rng.int(2, d === 'leicht' ? Math.min(4, maxE) : maxE);
      const val = base ** exp;
      return buildRichQuestion({
        expression: `${base}^? = ${val}`,
        prompt: 'Welcher Exponent fehlt?',
        correctLabel: `${exp}`,
        wrongLabels: numericDistractors(exp, [exp + 1, Math.max(1, exp - 1), exp + 2], '', 0),
        hint: `Wie oft musst du ${base} mit sich selbst multiplizieren, um ${val} zu erhalten?`,
        explain: `${base}^${exp} = ${val}.`,
        tag: 'Umkehraufgabe',
        archetype: 'pot-find-exp',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: exp},
      });
    },
  },
  {
    archetype: 'pot-neg-base',
    build: (rng, d) => {
      const a = rng.int(2, d === 'leicht' ? 5 : 8);
      const exp = rng.pick([2, 3, 4]);
      const withParen = rng.chance(0.55);
      const ans = withParen ? (-a) ** exp : -(a ** exp);
      const expr = withParen ? `(−${a})^${exp}` : `−${a}^${exp}`;
      return buildRichQuestion({
        expression: expr,
        prompt: 'Achte genau auf Klammer und Vorzeichen!',
        correctLabel: `${ans}`,
        wrongLabels: numericDistractors(ans, [-ans, -a * exp, a * exp], '', 0, true),
        hint: withParen
          ? 'Das Minus steht IN der Klammer und wird mitpotenziert.'
          : 'Ohne Klammer gehört das Minus NICHT zur Basis: erst potenzieren, dann Minus davor.',
        explain: `${expr} = ${ans}.`,
        tag: 'Fehlersuche',
        archetype: 'pot-neg-base',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: ans, quickKeys: ['-']},
      });
    },
  },
  {
    archetype: 'pot-zero-one',
    build: (rng, d) => {
      const base = rng.int(2, 25);
      const isZero = rng.chance(0.65);
      const ans = isZero ? 1 : base;
      return buildRichQuestion({
        expression: `${base}^${isZero ? 0 : 1}`,
        prompt: 'Welchen Wert hat diese besondere Potenz?',
        correctLabel: `${ans}`,
        wrongLabels: numericDistractors(ans, [0, base, base * 2, 1], '', 0, true),
        hint: 'Für jede Zahl a ≠ 0 gilt: a⁰ = 1 und a¹ = a.',
        explain: `${base}^${isZero ? 0 : 1} = ${ans}.`,
        tag: 'Konzept',
        archetype: 'pot-zero-one',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: ans},
      });
    },
  },
  {
    archetype: 'pot-compare',
    build: (rng, d) => {
      const pairs: Array<[number, number, number, number]> = [
        [2, 5, 5, 2],
        [2, 6, 4, 3],
        [3, 4, 4, 3],
        [2, 4, 4, 2],
        [3, 3, 5, 2],
        [2, 7, 5, 3],
      ];
      const [a, b, c, e] = rng.pick(pairs);
      const v1 = a ** b;
      const v2 = c ** e;
      const sym = v1 > v2 ? '>' : v1 < v2 ? '<' : '=';
      return buildRichQuestion({
        expression: `${a}^${b}   ☐   ${c}^${e}`,
        prompt: 'Welches Vergleichszeichen gehört in das Kästchen?',
        correctLabel: sym,
        wrongLabels: ['<', '>', '=', 'nicht vergleichbar'].filter((s) => s !== sym),
        hint: 'Berechne beide Potenzen getrennt und vergleiche die Ergebnisse.',
        explain: `${a}^${b} = ${v1} und ${c}^${e} = ${v2}, also ${v1} ${sym} ${v2}.`,
        tag: 'Vergleich',
        archetype: 'pot-compare',
        difficulty: d,
        rng,
        forceChoice: true,
      });
    },
  },
];

const tenPowerFactories: ArchetypeFactory[] = [
  {
    archetype: 'ten-eval',
    build: (rng, d) => {
      const exp = rng.int(1, d === 'leicht' ? 5 : 6);
      const ans = 10 ** exp;
      return buildRichQuestion({
        expression: `10^${exp}`,
        prompt: 'Schreibe als normale Zahl.',
        correctLabel: fmtIntDe(ans),
        wrongLabels: makeUniqueDistractors(
          fmtIntDe(ans),
          [fmtIntDe(10 ** (exp + 1)), fmtIntDe(Math.max(1, 10 ** (exp - 1))), `${10 * exp}`],
          (k) => fmtIntDe(ans + k * 10),
        ),
        hint: 'Der Exponent gibt die Anzahl der Nullen hinter der 1 an.',
        explain: `10^${exp} ist eine 1 mit ${exp} Nullen: ${fmtIntDe(ans)}.`,
        tag: 'Rechnen',
        archetype: 'ten-eval',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: ans},
      });
    },
  },
  {
    archetype: 'ten-reverse',
    build: (rng, d) => {
      const exp = rng.int(2, 7);
      const val = 10 ** exp;
      return buildRichQuestion({
        expression: `${fmtIntDe(val)} = 10^?`,
        prompt: 'Welche Zehnerpotenz entspricht dieser Zahl?',
        correctLabel: `10^${exp}`,
        wrongLabels: [`10^${exp - 1}`, `10^${exp + 1}`, `10^${exp + 2}`],
        hint: 'Zähle alle Nullen der Zahl.',
        explain: `${fmtIntDe(val)} hat ${exp} Nullen → 10^${exp}.`,
        tag: 'Umkehraufgabe',
        archetype: 'ten-reverse',
        difficulty: d,
        rng,
        forceChoice: true,
      });
    },
  },
  {
    archetype: 'ten-sci',
    build: (rng, d) => {
      const coeff = d === 'leicht' ? rng.int(2, 9) : rng.int(12, 85) / 10;
      const exp = rng.int(2, 5);
      const ans = Math.round(coeff * 10 ** exp);
      return buildRichQuestion({
        expression: `${fmtDe(coeff)} · 10^${exp}`,
        prompt: 'Schreibe die wissenschaftliche Zahl aus.',
        correctLabel: fmtIntDe(ans),
        wrongLabels: makeUniqueDistractors(
          fmtIntDe(ans),
          [fmtIntDe(ans * 10), fmtIntDe(Math.max(1, Math.round(ans / 10))), fmtIntDe(Math.round(coeff * exp * 10))],
          (k) => fmtIntDe(ans + k * 100),
        ),
        hint: `Verschiebe das Komma um ${exp} Stellen nach rechts.`,
        explain: `${fmtDe(coeff)} · ${fmtIntDe(10 ** exp)} = ${fmtIntDe(ans)}.`,
        tag: 'Rechnen',
        archetype: 'ten-sci',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: ans},
      });
    },
  },
  {
    archetype: 'ten-neg',
    build: (rng, d) => {
      const exp = rng.int(1, d === 'leicht' ? 3 : 4);
      const ans = Number((10 ** -exp).toFixed(exp));
      const str = ans.toFixed(exp).replace('.', ',');
      return buildRichQuestion({
        expression: `10^(−${exp})`,
        prompt: 'Schreibe als Dezimalzahl.',
        correctLabel: str,
        wrongLabels: makeUniqueDistractors(
          str,
          [
            (10 ** -(exp + 1)).toFixed(exp + 1).replace('.', ','),
            exp > 1 ? (10 ** -(exp - 1)).toFixed(exp - 1).replace('.', ',') : '1',
            `−${fmtIntDe(10 ** exp)}`,
          ],
          (k) => `0,${'0'.repeat(k)}1`,
        ),
        hint: `10^(−${exp}) = 1 / 10^${exp} (${exp} Nachkommastellen).`,
        explain: `10^(−${exp}) = ${str}.`,
        tag: 'Konzept',
        archetype: 'ten-neg',
        difficulty: d,
        rng,
        forceChoice: true,
      });
    },
  },
];

const rootFactories: ArchetypeFactory[] = [
  {
    archetype: 'root-direct',
    build: (rng, d) => {
      const r = scaleInt(d, rng, [2, 7, 12], [11, 18, 25]);
      return buildRichQuestion({
        expression: `√${r * r}`,
        prompt: 'Ziehe die Quadratwurzel.',
        correctLabel: `${r}`,
        wrongLabels: numericDistractors(r, [r + 1, Math.max(1, r - 1), Math.round((r * r) / 2)], '', 0),
        hint: `Welche positive Zahl ergibt mit sich selbst multipliziert ${r * r}?`,
        explain: `${r} · ${r} = ${r * r}, also √${r * r} = ${r}.`,
        tag: 'Rechnen',
        archetype: 'root-direct',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: r},
      });
    },
  },
  {
    archetype: 'root-reverse',
    build: (rng, d) => {
      const r = scaleInt(d, rng, [3, 6, 11], [10, 15, 22]);
      const ans = r * r;
      return buildRichQuestion({
        expression: `√x = ${r}`,
        prompt: 'Bestimme die Zahl x unter der Wurzel.',
        correctLabel: `${ans}`,
        wrongLabels: numericDistractors(ans, [r * 2, ans + r, ans - r], '', 0),
        hint: 'Quadriere beide Seiten der Gleichung.',
        explain: `x = ${r}² = ${ans}.`,
        tag: 'Umkehraufgabe',
        archetype: 'root-reverse',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: ans, prefix: 'x ='},
      });
    },
  },
  {
    archetype: 'root-sum',
    build: (rng, d) => {
      const a = rng.int(2, d === 'leicht' ? 8 : 13);
      const b = rng.int(2, d === 'leicht' ? 8 : 13);
      const isSub = rng.chance(0.4) && a > b;
      const ans = isSub ? a - b : a + b;
      const op = isSub ? '−' : '+';
      return buildRichQuestion({
        expression: `√${a * a} ${op} √${b * b}`,
        prompt: 'Berechne den Term.',
        correctLabel: `${ans}`,
        wrongLabels: numericDistractors(ans, [Math.round(Math.sqrt(Math.abs(a * a + (isSub ? -b * b : b * b)))), ans + 2, ans - 1], '', 0),
        hint: 'Ziehe zuerst jede Wurzel einzeln!',
        explain: `√${a * a} = ${a} und √${b * b} = ${b}; ${a} ${op} ${b} = ${ans}.`,
        tag: 'Rechnen',
        archetype: 'root-sum',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: ans},
      });
    },
  },
  {
    archetype: 'root-bounds',
    build: (rng, d) => {
      const lo = rng.int(3, d === 'leicht' ? 8 : 13);
      const n = rng.int(lo * lo + 1, (lo + 1) * (lo + 1) - 1);
      const correct = `zwischen ${lo} und ${lo + 1}`;
      return buildRichQuestion({
        expression: `√${n}`,
        prompt: 'Zwischen welchen beiden ganzen Zahlen liegt die Wurzel?',
        correctLabel: correct,
        wrongLabels: [
          `zwischen ${lo - 1} und ${lo}`,
          `zwischen ${lo + 1} und ${lo + 2}`,
          `zwischen ${lo + 2} und ${lo + 3}`,
        ],
        hint: `Suche die Quadratzahlen direkt unter und über ${n}.`,
        explain: `${lo}² = ${lo * lo} < ${n} < ${(lo + 1) * (lo + 1)} = ${lo + 1}².`,
        tag: 'Vergleich',
        archetype: 'root-bounds',
        difficulty: d,
        rng,
        forceChoice: true,
      });
    },
  },
  {
    archetype: 'root-square-area',
    build: (rng, d) => {
      const a = scaleInt(d, rng, [4, 7, 11], [12, 16, 24]);
      return buildRichQuestion({
        story: `Ein quadratisches Grundstück hat einen Flächeninhalt von ${a * a} m².`,
        expression: `A = ${a * a} m²   →   a = ?`,
        prompt: 'Wie lang ist eine Seitenlänge des Quadrats?',
        correctLabel: `${a} m`,
        wrongLabels: numericDistractors(a, [Math.round((a * a) / 4), a + 2, Math.max(1, a - 2)], 'm', 0),
        hint: 'Ziehe die Quadratwurzel aus dem Flächeninhalt.',
        explain: `a = √${a * a} = ${a} m.`,
        visual: {kind: 'rectangle', widthLabel: 'a = ?', heightLabel: 'a = ?'},
        tag: 'Alltag',
        archetype: 'root-square-area',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: a, unit: 'm'},
      });
    },
  },
];

const powerRulesFactories: ArchetypeFactory[] = [
  {
    archetype: 'pr-mul',
    build: (rng, d) => {
      const base = rng.pick(['2', '3', '4', '5', '7', 'x', 'a']);
      const m = rng.int(2, 6);
      const n = rng.int(2, 7);
      const correct = `${base}^${m + n}`;
      return buildRichQuestion({
        expression: `${base}^${m} · ${base}^${n}`,
        prompt: 'Fasse zu einer Potenz zusammen.',
        correctLabel: correct,
        wrongLabels: makeUniqueDistractors(
          correct,
          [`${base}^${m * n}`, `${base}^${Math.abs(m - n) || 1}`, `(${base}·${base})^${m + n}`],
          (k) => `${base}^${m + n + k}`,
        ),
        hint: 'Bei gleicher Basis werden die Exponenten beim Multiplizieren addiert.',
        explain: `${base}^${m} · ${base}^${n} = ${base}^(${m}+${n}) = ${correct}.`,
        tag: 'Konzept',
        archetype: 'pr-mul',
        difficulty: d,
        rng,
        forceChoice: true,
      });
    },
  },
  {
    archetype: 'pr-div',
    build: (rng, d) => {
      const base = rng.pick(['2', '3', '5', '6', 'x', 'a']);
      const n = rng.int(2, 5);
      const diff = rng.int(2, 6);
      const m = n + diff;
      const correct = `${base}^${diff}`;
      return buildRichQuestion({
        expression: `${base}^${m} : ${base}^${n}`,
        prompt: 'Vereinfache mithilfe der Potenzgesetze.',
        correctLabel: correct,
        wrongLabels: makeUniqueDistractors(
          correct,
          [`${base}^${m + n}`, `${base}^${m * n}`, `${base}^${diff + 1}`],
          (k) => `${base}^${diff + k + 1}`,
        ),
        hint: 'Bei gleicher Basis werden die Exponenten beim Dividieren subtrahiert.',
        explain: `${base}^${m} : ${base}^${n} = ${base}^(${m}−${n}) = ${correct}.`,
        tag: 'Konzept',
        archetype: 'pr-div',
        difficulty: d,
        rng,
        forceChoice: true,
      });
    },
  },
  {
    archetype: 'pr-pow',
    build: (rng, d) => {
      const base = rng.pick(['2', '3', '5', 'x', 'y']);
      const m = rng.int(2, 5);
      const n = rng.int(2, 4);
      const correct = `${base}^${m * n}`;
      return buildRichQuestion({
        expression: `(${base}^${m})^${n}`,
        prompt: 'Potenziere die Potenz.',
        correctLabel: correct,
        wrongLabels: makeUniqueDistractors(
          correct,
          [`${base}^${m + n}`, `${base}^${m ** n}`, `${base}^${m * n + 1}`],
          (k) => `${base}^${m * n + k + 1}`,
        ),
        hint: 'Wird eine Potenz potenziert, multipliziert man die Exponenten.',
        explain: `(${base}^${m})^${n} = ${base}^(${m}·${n}) = ${correct}.`,
        tag: 'Konzept',
        archetype: 'pr-pow',
        difficulty: d,
        rng,
        forceChoice: true,
      });
    },
  },
  {
    archetype: 'pr-same-exp',
    build: (rng, d) => {
      const a = rng.int(2, 5);
      const b = rng.int(2, 6);
      const n = rng.int(2, 5);
      const correct = `${a * b}^${n}`;
      return buildRichQuestion({
        expression: `${a}^${n} · ${b}^${n}`,
        prompt: 'Fasse bei gleichem Exponenten zusammen.',
        correctLabel: correct,
        wrongLabels: makeUniqueDistractors(
          correct,
          [`${a * b}^${2 * n}`, `${a + b}^${n}`, `${a + b}^${2 * n}`],
          (k) => `${a * b + k}^${n}`,
        ),
        hint: 'Regel: aⁿ · bⁿ = (a · b)ⁿ.',
        explain: `${a}^${n} · ${b}^${n} = (${a} · ${b})^${n} = ${correct}.`,
        tag: 'Konzept',
        archetype: 'pr-same-exp',
        difficulty: d,
        rng,
        forceChoice: true,
      });
    },
  },
];

const expGrowthFactories: ArchetypeFactory[] = [
  {
    archetype: 'exp-value',
    build: (rng, d) => {
      const start = rng.pick([10, 20, 25, 50, 100, 200]);
      const factor = rng.pick([2, 3]);
      const steps = rng.int(2, factor === 2 ? (d === 'leicht' ? 3 : 5) : 3);
      const ans = start * factor ** steps;
      return buildRichQuestion({
        story: `Eine Bakterienkultur startet mit ${start} Zellen und ${factor === 2 ? 'verdoppelt' : 'verdreifacht'} sich jede Stunde.`,
        expression: `${start} · ${factor}^${steps}`,
        prompt: `Wie viele Zellen sind es nach ${steps} Stunden?`,
        correctLabel: `${ans}`,
        wrongLabels: numericDistractors(ans, [start * factor * steps, start * factor ** (steps - 1), ans + start], '', 0),
        hint: `Multipliziere ${start} insgesamt ${steps}-mal mit ${factor}.`,
        explain: `${start} · ${factor}^${steps} = ${start} · ${factor ** steps} = ${ans}.`,
        tag: 'Alltag',
        archetype: 'exp-value',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: ans},
      });
    },
  },
  {
    archetype: 'exp-factor',
    build: (rng, d) => {
      const rate = rng.pick([4, 5, 8, 10, 12, 15, 20, 25, 30, 35]);
      const isGrow = rng.chance(0.55);
      const q = Number((isGrow ? 1 + rate / 100 : 1 - rate / 100).toFixed(2));
      return buildRichQuestion({
        expression: `${isGrow ? 'Wachstum' : 'Abnahme'} um ${rate}% pro Jahr`,
        prompt: 'Wie lautet der zugehörige Wachstumsfaktor q?',
        correctLabel: fmtDe(q, 2),
        wrongLabels: numericDistractors(q, [isGrow ? 1 - rate / 100 : 1 + rate / 100, rate / 100, q + 0.1], '', 2),
        hint: isGrow ? 'q = 1 + p/100' : 'q = 1 − p/100',
        explain: `q = 1 ${isGrow ? '+' : '−'} ${fmtDe(rate / 100, 2)} = ${fmtDe(q, 2)}.`,
        tag: 'Konzept',
        archetype: 'exp-factor',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: q, prefix: 'q =', quickKeys: [',']},
      });
    },
  },
  {
    archetype: 'exp-pct-from-q',
    build: (rng, d) => {
      const rate = rng.pick([5, 8, 12, 15, 20, 25, 40]);
      const isGrow = rng.chance(0.5);
      const q = Number((isGrow ? 1 + rate / 100 : 1 - rate / 100).toFixed(2));
      const correct = `${isGrow ? 'Zunahme' : 'Abnahme'} um ${rate}%`;
      return buildRichQuestion({
        expression: `f(t) = 500 · ${fmtDe(q, 2)}^t`,
        prompt: 'Wie verändert sich der Bestand in jedem Schritt?',
        correctLabel: correct,
        wrongLabels: [
          `${isGrow ? 'Abnahme' : 'Zunahme'} um ${rate}%`,
          `Zunahme um ${Math.round(q * 100)}%`,
          `Abnahme um ${100 - rate}%`,
        ],
        hint: 'Vergleiche den Faktor q mit 1 (100%).',
        explain: `${fmtDe(q, 2)} = ${Math.round(q * 100)}% → ${correct}.`,
        tag: 'Konzept',
        archetype: 'exp-pct-from-q',
        difficulty: d,
        rng,
        forceChoice: true,
      });
    },
  },
  {
    archetype: 'exp-half',
    build: (rng, d) => {
      const steps = rng.int(2, 4);
      const end = rng.pick([10, 15, 20, 25, 30, 50]);
      const start = end * 2 ** steps;
      return buildRichQuestion({
        story: `Ein Stoff mit ${start} g halbiert seine Masse alle 10 Minuten.`,
        expression: `${start} · 0,5^${steps}`,
        prompt: `Wie viel Gramm sind nach ${steps * 10} Minuten noch übrig?`,
        correctLabel: `${end} g`,
        wrongLabels: numericDistractors(end, [end * 2, Math.max(1, end / 2), start / steps], 'g', 0),
        hint: `Halbiere ${start} insgesamt ${steps}-mal hintereinander.`,
        explain: `${start} ÷ ${2 ** steps} = ${end} g.`,
        tag: 'Alltag',
        archetype: 'exp-half',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: end, unit: 'g'},
      });
    },
  },
];

const logFactories: ArchetypeFactory[] = [
  {
    archetype: 'log-eval',
    build: (rng, d) => {
      const base = rng.pick(d === 'leicht' ? [2, 10] : [2, 3, 4, 5, 10]);
      const maxE = base === 2 ? 7 : base === 10 ? 5 : base === 3 ? 4 : 3;
      const e = rng.int(1, maxE);
      const val = base ** e;
      const sub = base === 2 ? '₂' : base === 3 ? '₃' : base === 4 ? '₄' : base === 5 ? '₅' : '₁₀';
      return buildRichQuestion({
        expression: `log${sub}(${val})`,
        prompt: 'Berechne den Logarithmus.',
        correctLabel: `${e}`,
        wrongLabels: numericDistractors(e, [e + 1, Math.max(0, e - 1), e + 2], '', 0),
        hint: `Frage: ${base} hoch WIE VIEL ergibt ${val}?`,
        explain: `${base}^${e} = ${val}, also log${sub}(${val}) = ${e}.`,
        tag: 'Rechnen',
        archetype: 'log-eval',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: e},
      });
    },
  },
  {
    archetype: 'log-reverse',
    build: (rng, d) => {
      const base = rng.pick([2, 3, 5, 10]);
      const e = rng.int(2, base === 2 ? 6 : 3);
      const val = base ** e;
      const sub = base === 2 ? '₂' : base === 3 ? '₃' : base === 5 ? '₅' : '₁₀';
      return buildRichQuestion({
        expression: `log${sub}(x) = ${e}`,
        prompt: 'Bestimme x.',
        correctLabel: `${val}`,
        wrongLabels: numericDistractors(val, [base * e, base ** (e - 1), val + base], '', 0),
        hint: `Schreibe als Potenz: x = ${base}^${e}.`,
        explain: `x = ${base}^${e} = ${val}.`,
        tag: 'Umkehraufgabe',
        archetype: 'log-reverse',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: val, prefix: 'x ='},
      });
    },
  },
  {
    archetype: 'log-base',
    build: (rng, d) => {
      const base = rng.int(2, d === 'leicht' ? 5 : 8);
      const e = rng.pick([2, 3]);
      const val = base ** e;
      return buildRichQuestion({
        expression: `log_b(${val}) = ${e}`,
        prompt: 'Welche Basis b ist gesucht?',
        correctLabel: `${base}`,
        wrongLabels: numericDistractors(base, [base + 1, Math.max(2, base - 1), Math.round(val / e)], '', 0),
        hint: `Es gilt b^${e} = ${val}.`,
        explain: `${base}^${e} = ${val} → b = ${base}.`,
        tag: 'Umkehraufgabe',
        archetype: 'log-base',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: base, prefix: 'b ='},
      });
    },
  },
  {
    archetype: 'log-zero-one',
    build: (rng, d) => {
      const base = rng.pick([2, 3, 5, 7, 10]);
      const isOne = rng.chance(0.5);
      const arg = isOne ? 1 : base;
      const ans = isOne ? 0 : 1;
      return buildRichQuestion({
        expression: `log_${base}(${arg})`,
        prompt: 'Welcher besondere Wert ergibt sich?',
        correctLabel: `${ans}`,
        wrongLabels: makeUniqueDistractors(`${ans}`, ['0', '1', `${base}`, '−1'], (k) => `${k + 1}`),
        hint: isOne ? `Denk an ${base}⁰ = 1.` : `Denk an ${base}¹ = ${base}.`,
        explain: `${base}^${ans} = ${arg} → Ergebnis ist ${ans}.`,
        tag: 'Konzept',
        archetype: 'log-zero-one',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: ans},
      });
    },
  },
];

// ===========================================================================
// 5. PROZENT
// ===========================================================================

const CLEAN_PCT_PAIRS: ReadonlyArray<[number, number, number]> = [
  [1, 2, 50],
  [1, 4, 25],
  [3, 4, 75],
  [1, 5, 20],
  [2, 5, 40],
  [3, 5, 60],
  [4, 5, 80],
  [1, 10, 10],
  [3, 10, 30],
  [7, 10, 70],
  [9, 10, 90],
  [1, 8, 12.5],
  [3, 8, 37.5],
  [5, 8, 62.5],
  [1, 20, 5],
  [3, 20, 15],
  [1, 25, 4],
];

const prozentAnschauungFactories: ArchetypeFactory[] = [
  {
    archetype: 'pct-pie',
    build: (rng, d) => {
      const pool = CLEAN_PCT_PAIRS.filter(([, den]) => den <= (d === 'leicht' ? 5 : 10));
      const [num, den, pct] = rng.pick(pool);
      return buildRichQuestion({
        expression: `${num} von ${den} Feldern markiert`,
        prompt: 'Wie viel Prozent der Kreisfläche sind eingefärbt?',
        correctLabel: `${fmtDe(pct)} %`,
        wrongLabels: numericDistractors(pct, [100 - pct, num * 10, den * 10], '%'),
        hint: 'Wandle den Anteil in Hundertstel um (Zähler : Nenner · 100).',
        explain: `${num}/${den} = ${fmtDe(pct)}%.`,
        visual: {kind: 'fractionPie', numerator: num, denominator: den, hideValueLabel: true},
        tag: 'Grafik',
        archetype: 'pct-pie',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: pct, unit: '%', quickKeys: [',']},
      });
    },
  },
  {
    archetype: 'pct-complement',
    build: (rng, d) => {
      const loaded = d === 'leicht' ? rng.pick([15, 20, 25, 30, 40, 60, 70, 75, 80, 85]) : rng.int(7, 93);
      const rest = 100 - loaded;
      const story = rng.pick([
        `Dein Handy-Akku zeigt ${loaded}% Ladung an.`,
        `Ein Download ist zu ${loaded}% abgeschlossen.`,
        `In einem Kino sind ${loaded}% der Plätze belegt.`,
      ]);
      return buildRichQuestion({
        story,
        expression: `100% − ${loaded}%`,
        prompt: 'Wie viel Prozent fehlen noch bis zum Ganzen?',
        correctLabel: `${rest} %`,
        wrongLabels: numericDistractors(rest, [rest + 10, Math.max(1, rest - 10), loaded], '%', 0),
        hint: 'Das Ganze entspricht immer 100%.',
        explain: `100% − ${loaded}% = ${rest}%.`,
        tag: 'Alltag',
        archetype: 'pct-complement',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: rest, unit: '%'},
      });
    },
  },
  {
    archetype: 'pct-grid',
    build: (rng, d) => {
      const k = rng.int(1, 9) * 10 + (d === 'leicht' ? 0 : rng.int(1, 9));
      const p = Math.min(98, k);
      return buildRichQuestion({
        expression: `${p} von 100 Kästchen`,
        prompt: 'Welcher Bruch und welcher Prozentsatz passen?',
        correctLabel: `${p}% (${fmtFrac(p, 100)})`,
        wrongLabels: makeUniqueDistractors(
          `${p}% (${fmtFrac(p, 100)})`,
          [`${100 - p}% (${fmtFrac(100 - p, 100)})`, `${p / 10}% (${p}/10)`, `${p}% (1/${Math.max(2, Math.round(100 / p))})`],
          (i) => `${Math.max(1, p + i * 5)}%`,
        ),
        hint: '„Prozent“ bedeutet „von Hundert“.',
        explain: `${p} von 100 sind ${p}% = ${p}/100 = ${fmtFrac(p, 100)}.`,
        tag: 'Konzept',
        archetype: 'pct-grid',
        difficulty: d,
        rng,
        forceChoice: true,
      });
    },
  },
];

const prozentBruchFactories: ArchetypeFactory[] = [
  {
    archetype: 'pb-pct-to-frac',
    build: (rng, d) => {
      const pool = d === 'leicht' ? CLEAN_PCT_PAIRS.slice(0, 11) : CLEAN_PCT_PAIRS;
      const [num, den, pct] = rng.pick(pool);
      const correct = `${num}/${den}`;
      return buildRichQuestion({
        expression: `${fmtDe(pct)}% als gekürzter Bruch`,
        prompt: 'Wandle in einen vollständig gekürzten Bruch um.',
        correctLabel: correct,
        wrongLabels: makeUniqueDistractors(
          correct,
          [`${Math.max(1, den - num)}/${den}`, `${num}/${den + 1}`, `${num + 1}/${den + 2}`],
          (k) => `${num}/${den + k}`,
        ),
        hint: 'Schreibe als Bruch mit 100 (bzw. 1 000) im Nenner und kürze.',
        explain: `${fmtDe(pct)}% = ${correct}.`,
        tag: 'Rechnen',
        archetype: 'pb-pct-to-frac',
        difficulty: d,
        rng,
        answerSpec: {kind: 'fraction', numerator: num, denominator: den, requireSimplified: true, quickKeys: ['/']},
      });
    },
  },
  {
    archetype: 'pb-frac-to-pct',
    build: (rng, d) => {
      const pool = d === 'leicht' ? CLEAN_PCT_PAIRS.slice(0, 11) : CLEAN_PCT_PAIRS;
      const [num, den, pct] = rng.pick(pool);
      return buildRichQuestion({
        expression: `${num}/${den} = ? %`,
        prompt: 'Wandle den Bruch in Prozent um.',
        correctLabel: `${fmtDe(pct)} %`,
        wrongLabels: numericDistractors(pct, [100 - pct, num * 10, Math.round(100 / den)], '%'),
        hint: 'Erweitere auf 100 im Nenner oder rechne Zähler : Nenner · 100.',
        explain: `${num} : ${den} · 100 = ${fmtDe(pct)}%.`,
        tag: 'Rechnen',
        archetype: 'pb-frac-to-pct',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: pct, unit: '%', quickKeys: [',']},
      });
    },
  },
  {
    archetype: 'pb-dec-to-pct',
    build: (rng, d) => {
      const pct = d === 'leicht' ? rng.pick([5, 10, 20, 25, 35, 50, 65, 75, 80, 90]) : rng.int(2, 99);
      const dec = pct / 100;
      return buildRichQuestion({
        expression: `${fmtDe(dec, 2)} = ? %`,
        prompt: 'Schreibe die Dezimalzahl als Prozentsatz.',
        correctLabel: `${pct} %`,
        wrongLabels: numericDistractors(pct, [pct / 10, pct * 10, 100 - pct], '%'),
        hint: 'Verschiebe das Komma um zwei Stellen nach rechts (· 100).',
        explain: `${fmtDe(dec, 2)} · 100 = ${pct}%.`,
        tag: 'Rechnen',
        archetype: 'pb-dec-to-pct',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: pct, unit: '%'},
      });
    },
  },
  {
    archetype: 'pb-compare',
    build: (rng, d) => {
      const [num, den, fracPct] = rng.pick(CLEAN_PCT_PAIRS.slice(0, 14));
      const offset = rng.pick([-10, -5, 0, 5, 10]);
      const otherPct = Math.max(5, Math.min(95, Math.round(fracPct + offset)));
      const sym = fracPct > otherPct ? '>' : fracPct < otherPct ? '<' : '=';
      return buildRichQuestion({
        expression: `${num}/${den}   ☐   ${otherPct}%`,
        prompt: 'Welches Zeichen passt?',
        correctLabel: sym,
        wrongLabels: ['<', '>', '=', 'unbestimmt'].filter((s) => s !== sym),
        hint: `Wandle ${num}/${den} zuerst in Prozent um.`,
        explain: `${num}/${den} = ${fmtDe(fracPct)}% ${sym} ${otherPct}%.`,
        tag: 'Vergleich',
        archetype: 'pb-compare',
        difficulty: d,
        rng,
        forceChoice: true,
      });
    },
  },
];

function cleanPercentCombo(rng: SeededRng, d: TaskDifficulty): {g: number; p: number; w: number} {
  const rates =
    d === 'leicht'
      ? [10, 20, 25, 50]
      : d === 'mittel'
        ? [5, 10, 15, 20, 25, 30, 40, 60, 75]
        : [4, 6, 8, 12, 15, 16, 18, 22, 35, 45, 65, 85];
  const p = rng.pick(rates);
  const step = 100 / gcd(p, 100);
  const mult = rng.int(2, d === 'leicht' ? 12 : Math.max(4, Math.floor(800 / step)));
  const g = step * mult;
  const w = (g * p) / 100;
  return {g, p, w};
}

const prozentWertFactory: ArchetypeFactory = {
  archetype: 'pw-calc',
  build: (rng, d) => {
    const {g, p, w} = cleanPercentCombo(rng, d);
    const unit = rng.pick([' €', ' g', ' m', '']);
    return buildRichQuestion({
      expression: `${p}% von ${g}${unit}`,
      prompt: 'Berechne den Prozentwert W.',
      correctLabel: fmtUnit(w, unit.trim()),
      wrongLabels: numericDistractors(w, [g - w, w * 2, Math.max(1, Math.round(w / 2)), w + p], unit.trim()),
      hint: 'Formel: W = G · p : 100 (oder über 10% bzw. 1% im Dreisatz).',
      explain: `${g} · ${p} : 100 = ${fmtDe(w)}${unit}.`,
      steps: [
        {label: 'Formel', math: 'W = G · p / 100'},
        {label: 'Rechnung', math: `W = ${g} · ${p} / 100 = ${fmtDe(w)}${unit}`},
      ],
      tag: 'Rechnen',
      archetype: 'pw-calc',
      difficulty: d,
      rng,
      answerSpec: {kind: 'number', value: w, unit: unit.trim() || undefined, quickKeys: [',']},
    });
  },
};

const prozentSatzFactory: ArchetypeFactory = {
  archetype: 'ps-calc',
  build: (rng, d) => {
    const {g, p, w} = cleanPercentCombo(rng, d);
    return buildRichQuestion({
      expression: `${fmtDe(w)} von ${g} = ? %`,
      prompt: 'Berechne den Prozentsatz p%.',
      correctLabel: `${p} %`,
      wrongLabels: numericDistractors(p, [100 - p, p + 5, Math.max(1, p - 5), p * 2], '%', 0),
      hint: 'Formel: p = W : G · 100.',
      explain: `${fmtDe(w)} : ${g} · 100 = ${p}%.`,
      steps: [
        {label: 'Formel', math: 'p = (W / G) · 100%'},
        {label: 'Rechnung', math: `p = (${fmtDe(w)} / ${g}) · 100% = ${p}%`},
      ],
      tag: 'Rechnen',
      archetype: 'ps-calc',
      difficulty: d,
      rng,
      answerSpec: {kind: 'number', value: p, unit: '%'},
    });
  },
};

const grundwertFactory: ArchetypeFactory = {
  archetype: 'gw-calc',
  build: (rng, d) => {
    const {g, p, w} = cleanPercentCombo(rng, d);
    const unit = rng.pick(['€', 'kg', 'km', '']);
    return buildRichQuestion({
      expression: `${fmtUnit(w, unit)} sind ${p}% von G`,
      prompt: 'Berechne den Grundwert G.',
      correctLabel: fmtUnit(g, unit),
      wrongLabels: numericDistractors(g, [Math.round((w * p) / 100), g + 50, Math.max(10, g - 40)], unit),
      hint: 'Formel: G = W : p · 100.',
      explain: `${fmtDe(w)} : ${p} · 100 = ${fmtUnit(g, unit)}.`,
      steps: [
        {label: 'Auf 1%', math: `${fmtDe(w)} : ${p} = ${fmtDe(w / p)}`},
        {label: 'Auf 100%', math: `${fmtDe(w / p)} · 100 = ${fmtUnit(g, unit)}`},
      ],
      tag: 'Umkehraufgabe',
      archetype: 'gw-calc',
      difficulty: d,
      rng,
      answerSpec: {kind: 'number', value: g, unit: unit || undefined},
    });
  },
};

const grundwertChangedFactory: ArchetypeFactory = {
  archetype: 'gw-changed',
  build: (rng, d) => {
    const increased = rng.chance(0.5);
    const rate = rng.pick(d === 'leicht' ? [10, 20, 25, 50] : [8, 12, 15, 19, 20, 25, 30, 40]);
    const original = rng.pick([80, 100, 120, 150, 200, 250, 300, 400, 500, 600, 800, 1200]);
    const newPct = increased ? 100 + rate : 100 - rate;
    const finalVal = Number(((original * newPct) / 100).toFixed(2));
    const story = increased
      ? rate === 19
        ? `Ein Bruttopreis beträgt ${fmtDe(finalVal)} € (inkl. 19% MwSt.).`
        : `Nach einer Preiserhöhung um ${rate}% kostet ein Artikel ${fmtDe(finalVal)} €.`
      : `Nach ${rate}% Rabatt kostet ein Artikel noch ${fmtDe(finalVal)} €.`;
    return buildRichQuestion({
      story,
      expression: `${fmtDe(finalVal)} € ≙ ${newPct}%   →   100% = ?`,
      prompt: 'Wie hoch war der ursprüngliche Grundwert (100%)?',
      correctLabel: `${original} €`,
      wrongLabels: numericDistractors(
        original,
        [Math.round(finalVal * (increased ? 1 - rate / 100 : 1 + rate / 100)), original + 50, Math.max(20, original - 50)],
        '€',
      ),
      hint: `${fmtDe(finalVal)} € entsprechen ${newPct}%. Teile durch ${fmtDe(newPct / 100, 2)}!`,
      explain: `${fmtDe(finalVal)} : ${fmtDe(newPct / 100, 2)} = ${original} €. (Nicht einfach ${rate}% vom neuen Preis nehmen!)`,
      steps: [
        {label: 'Zuordnung', math: `${newPct}% ≙ ${fmtDe(finalVal)} €`},
        {label: 'Division', math: `G = ${fmtDe(finalVal)} : ${fmtDe(newPct / 100, 2)} = ${original} €`},
      ],
      tag: 'Umkehraufgabe',
      archetype: 'gw-changed',
      difficulty: d,
      rng,
      answerSpec: {kind: 'number', value: original, unit: '€'},
    });
  },
};

const prozentTextFactories: ArchetypeFactory[] = [
  {
    archetype: 'ptxt-discount',
    build: (rng, d) => {
      const item = rng.pick(['Jacke', 'Rucksack', 'Fahrrad', 'Kopfhörer', 'Sneaker', 'Skateboard', 'Trikot']);
      const price = rng.pick([40, 50, 60, 80, 90, 120, 140, 160, 200, 240, 320]);
      const disc = rng.pick(d === 'leicht' ? [10, 20, 25, 50] : [5, 15, 20, 25, 30, 35, 40]);
      const finalPrice = Number(((price * (100 - disc)) / 100).toFixed(2));
      return buildRichQuestion({
        story: `Ein/e ${item} kostet regulär ${price} € und wird im Sale um ${disc}% reduziert.`,
        expression: `${price} € − ${disc}%`,
        prompt: 'Wie hoch ist der neue Preis?',
        correctLabel: fmtUnit(finalPrice, '€'),
        wrongLabels: numericDistractors(finalPrice, [(price * disc) / 100, price - disc, finalPrice + 10], '€'),
        hint: `Es bleiben ${100 - disc}% des alten Preises übrig.`,
        explain: `Rabatt: ${fmtDe((price * disc) / 100)} €. Neuer Preis: ${price} − ${fmtDe((price * disc) / 100)} = ${fmtUnit(finalPrice, '€')}.`,
        tag: 'Alltag',
        archetype: 'ptxt-discount',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: finalPrice, unit: '€', quickKeys: [',']},
      });
    },
  },
  {
    archetype: 'ptxt-increase',
    build: (rng, d) => {
      const base = rng.pick([50, 80, 100, 120, 150, 200, 250, 400, 500]);
      const inc = rng.pick(d === 'leicht' ? [10, 20, 25] : [4, 8, 12, 15, 19, 30]);
      const res = Number(((base * (100 + inc)) / 100).toFixed(2));
      const ctx = rng.pick([
        `Ein Verein hat ${base} Mitglieder. Die Zahl steigt um ${inc}%.`,
        `Ein Nettopreis liegt bei ${base} €. Es kommen ${inc}% Aufschlag hinzu.`,
      ]);
      return buildRichQuestion({
        story: ctx,
        expression: `${base} + ${inc}%`,
        prompt: 'Wie groß ist der neue Wert?',
        correctLabel: fmtDe(res),
        wrongLabels: numericDistractors(res, [(base * inc) / 100, base + inc, base - (base * inc) / 100], ''),
        hint: `Multipliziere mit ${fmtDe(1 + inc / 100, 2)} (oder addiere ${inc}% zu ${base}).`,
        explain: `${base} · ${fmtDe(1 + inc / 100, 2)} = ${fmtDe(res)}.`,
        tag: 'Alltag',
        archetype: 'ptxt-increase',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: res, quickKeys: [',']},
      });
    },
  },
  {
    archetype: 'ptxt-score',
    build: (rng, d) => {
      const {g, p, w} = cleanPercentCombo(rng, d);
      const total = Math.min(200, g);
      const rate = total === g ? p : rng.pick([20, 25, 40, 50, 60, 75, 80, 90]);
      const hits = total === g ? w : (total * rate) / 100;
      return buildRichQuestion({
        story: `Bei einer Prüfung erreicht Jonas ${fmtDe(hits)} von ${total} möglichen Punkten.`,
        expression: `${fmtDe(hits)} / ${total}`,
        prompt: 'Wie viel Prozent der Punkte hat er erreicht?',
        correctLabel: `${rate} %`,
        wrongLabels: numericDistractors(rate, [100 - rate, rate + 5, Math.max(5, rate - 5)], '%', 0),
        hint: 'Teile erreichte Punkte durch Gesamtpunkte und multipliziere mit 100.',
        explain: `${fmtDe(hits)} : ${total} · 100 = ${rate}%.`,
        tag: 'Alltag',
        archetype: 'ptxt-score',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: rate, unit: '%'},
      });
    },
  },
  grundwertChangedFactory,
];

const dreisatzFactories: ArchetypeFactory[] = [
  {
    archetype: 'drei-shop',
    build: (rng, d) => {
      const goods = [
        {name: 'Hefte', unit: rng.pick([1.5, 2, 2.5, 3, 4])},
        {name: 'kg Äpfel', unit: rng.pick([2, 2.5, 3, 3.5])},
        {name: 'm Stoff', unit: rng.pick([4, 5, 6, 8, 9])},
        {name: 'Kinotickets', unit: rng.pick([6, 7, 8, 9, 11])},
        {name: 'Brötchen', unit: rng.pick([0.4, 0.5, 0.6, 0.8])},
      ];
      const g = rng.pick(goods);
      const q1 = rng.int(2, d === 'leicht' ? 5 : 8);
      let q2 = rng.int(3, d === 'leicht' ? 9 : 14);
      if (q2 === q1) q2 = q1 + 3;
      const p1 = Number((q1 * g.unit).toFixed(2));
      const p2 = Number((q2 * g.unit).toFixed(2));
      return buildRichQuestion({
        story: `${q1} ${g.name} kosten ${fmtDe(p1)} €.`,
        expression: `${q1} → ${fmtDe(p1)} €   |   ${q2} → ? €`,
        prompt: `Wie viel kosten ${q2} ${g.name}?`,
        correctLabel: fmtUnit(p2, '€'),
        wrongLabels: numericDistractors(p2, [p2 + g.unit, Math.max(0.5, p2 - g.unit), p1 + (q2 - q1)], '€'),
        hint: `Rechne zuerst den Preis für 1 Einheit aus (${fmtDe(p1)} € : ${q1}).`,
        explain: `1 Einheit kostet ${fmtDe(g.unit)} €. ${q2} · ${fmtDe(g.unit)} € = ${fmtUnit(p2, '€')}.`,
        tag: 'Alltag',
        archetype: 'drei-shop',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: p2, unit: '€', quickKeys: [',']},
      });
    },
  },
  prozentWertFactory,
  grundwertFactory,
  prozentSatzFactory,
];

// ===========================================================================
// 6. RATIONALE ZAHLEN
// ===========================================================================

const rationalFactories: ArchetypeFactory[] = [
  {
    archetype: 'rat-add',
    build: (rng, d) => {
      const a = -rng.int(2, d === 'leicht' ? 9 : 25);
      const b = nonZeroInt(rng, d === 'leicht' ? -6 : -20, d === 'leicht' ? 12 : 28);
      const ans = a + b;
      const expr = b < 0 ? `${a} + (${b})` : `${a} + ${b}`;
      const showLine = Math.abs(a) <= 8 && Math.abs(ans) <= 8;
      return buildRichQuestion({
        expression: expr.replace(/-/g, '−'),
        prompt: 'Berechne das Ergebnis.',
        correctLabel: `${ans}`,
        wrongLabels: numericDistractors(ans, [a - b, -ans, ans + 2, ans - 2], '', 0, true),
        hint: b > 0 ? 'Plus heißt auf der Zahlengeraden nach rechts gehen.' : 'Eine negative Zahl addieren heißt nach links gehen.',
        explain: `${expr.replace(/-/g, '−')} = ${ans}.`,
        visual: showLine
          ? {kind: 'numberLine', min: -10, max: 10, step: 2, marker: a, markerLabel: 'Start'}
          : undefined,
        tag: 'Rechnen',
        archetype: 'rat-add',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: ans, quickKeys: ['-']},
      });
    },
  },
  {
    archetype: 'rat-sub-neg',
    build: (rng, d) => {
      const a = rng.int(d === 'leicht' ? -8 : -24, d === 'leicht' ? 10 : 24);
      const b = rng.int(2, d === 'leicht' ? 9 : 22);
      const doubleMinus = rng.chance(0.6);
      const ans = doubleMinus ? a + b : a - b;
      const expr = doubleMinus ? `${a} − (−${b})` : `${a} − ${b}`;
      return buildRichQuestion({
        expression: expr.replace(/-/g, '−'),
        prompt: 'Achte auf die Vorzeichenregel!',
        correctLabel: `${ans}`,
        wrongLabels: numericDistractors(ans, [doubleMinus ? a - b : a + b, -ans, ans + 2], '', 0, true),
        hint: doubleMinus ? 'Minus und Minus hintereinander ergibt Plus!' : 'Gehe auf der Zahlengeraden nach links.',
        explain: doubleMinus
          ? `${a} − (−${b}) = ${a} + ${b} = ${ans}.`
          : `${a} − ${b} = ${ans}.`,
        tag: 'Rechnen',
        archetype: 'rat-sub-neg',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: ans, quickKeys: ['-']},
      });
    },
  },
  {
    archetype: 'rat-mul',
    build: (rng, d) => {
      const a = nonZeroInt(rng, d === 'leicht' ? -7 : -14, d === 'leicht' ? 7 : 14);
      const b = -rng.int(2, d === 'leicht' ? 8 : 12);
      const ans = a * b;
      return buildRichQuestion({
        expression: `${a < 0 ? `−${Math.abs(a)}` : a} · (−${Math.abs(b)})`,
        prompt: 'Berechne das Produkt.',
        correctLabel: `${ans}`,
        wrongLabels: numericDistractors(ans, [-ans, a + b, ans + Math.abs(b)], '', 0, true),
        hint: 'Gleiche Vorzeichen → Plus. Verschiedene Vorzeichen → Minus.',
        explain: `${a} · (${b}) = ${ans}.`,
        tag: 'Rechnen',
        archetype: 'rat-mul',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: ans, quickKeys: ['-']},
      });
    },
  },
  {
    archetype: 'rat-div',
    build: (rng, d) => {
      const b = nonZeroInt(rng, -9, 9);
      const q = nonZeroInt(rng, d === 'leicht' ? -8 : -14, d === 'leicht' ? 8 : 14);
      const a = b * q;
      if (a > 0 && b > 0) {
        return buildRichQuestion({
          expression: `(−${a}) ÷ ${b}`,
          prompt: 'Berechne den Quotienten.',
          correctLabel: `${-q}`,
          wrongLabels: numericDistractors(-q, [q, -q + 2, -q - 2], '', 0, true),
          hint: 'Minus geteilt durch Plus ergibt Minus.',
          explain: `(−${a}) ÷ ${b} = ${-q}.`,
          tag: 'Rechnen',
          archetype: 'rat-div',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: -q, quickKeys: ['-']},
        });
      }
      return buildRichQuestion({
        expression: `${a < 0 ? `(−${Math.abs(a)})` : a} ÷ ${b < 0 ? `(−${Math.abs(b)})` : b}`,
        prompt: 'Berechne den Quotienten.',
        correctLabel: `${q}`,
        wrongLabels: numericDistractors(q, [-q, q + 2, q - 2], '', 0, true),
        hint: 'Auch beim Teilen gilt: gleiche Vorzeichen → +, ungleiche → −.',
        explain: `${a} ÷ (${b}) = ${q}.`,
        tag: 'Rechnen',
        archetype: 'rat-div',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: q, quickKeys: ['-']},
      });
    },
  },
  {
    archetype: 'rat-story',
    build: (rng, d) => {
      const start = -rng.int(2, 18);
      const delta = rng.int(4, 24);
      const up = rng.chance(0.55);
      const end = up ? start + delta : start - delta;
      const isTemp = rng.chance(0.5);
      const story = isTemp
        ? `Morgens hat es ${start} °C. Bis zum Mittag ${up ? 'steigt' : 'fällt'} die Temperatur um ${delta} °C.`
        : `Ein Konto steht bei ${start * 10} €. Es werden ${delta * 10} € ${up ? 'eingezahlt' : 'abgehoben'}.`;
      const ans = isTemp ? end : end * 10;
      const unit = isTemp ? '°C' : '€';
      return buildRichQuestion({
        story,
        expression: isTemp
          ? `−${Math.abs(start)} °C ${up ? '+' : '−'} ${delta} °C`
          : `−${Math.abs(start * 10)} € ${up ? '+' : '−'} ${delta * 10} €`,
        prompt: isTemp ? 'Wie warm ist es mittags?' : 'Wie lautet der neue Kontostand?',
        correctLabel: fmtUnit(ans, unit, 0),
        wrongLabels: numericDistractors(ans, [-ans, isTemp ? (up ? start - delta : start + delta) : (up ? (start - delta) * 10 : (start + delta) * 10)], unit, 0, true),
        hint: up ? 'Addiere zum negativen Startwert.' : 'Gehe noch weiter in den negativen Bereich.',
        explain: `Neuer Wert: ${fmtUnit(ans, unit, 0)}.`,
        tag: 'Alltag',
        archetype: 'rat-story',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: ans, unit, quickKeys: ['-']},
      });
    },
  },
  {
    archetype: 'rat-order',
    build: (rng, d) => {
      const nums = rng.shuffle([-12, -8.5, -7, -4.2, -3, -1.5, -0.4, 0, 1.2, 4]).slice(0, 4);
      const askSmallest = rng.chance(0.5);
      const target = askSmallest ? Math.min(...nums) : Math.max(...nums);
      return buildRichQuestion({
        expression: nums.map((n) => fmtDe(n).replace('-', '−')).join('   ;   '),
        prompt: askSmallest ? 'Welche Zahl ist die KLEINSTE?' : 'Welche Zahl ist die GRÖSSTE?',
        correctLabel: fmtDe(target).replace('-', '−'),
        wrongLabels: nums.filter((n) => n !== target).map((n) => fmtDe(n).replace('-', '−')),
        hint: 'Je weiter links auf der Zahlengeraden, desto kleiner ist die Zahl!',
        explain: `Sortiert: ${[...nums].sort((a, b) => a - b).map((n) => fmtDe(n).replace('-', '−')).join(' < ')}.`,
        tag: 'Vergleich',
        archetype: 'rat-order',
        difficulty: d,
        rng,
        forceChoice: true,
      });
    },
  },
];

// ===========================================================================
// 7. WAHRSCHEINLICHKEIT
// ===========================================================================

const kombFactories: ArchetypeFactory[] = [
  {
    archetype: 'komb-prod2',
    build: (rng, d) => {
      const pairs = [
        ['Oberteile', 'Hosen', 'Outfits'],
        ['Vorspeisen', 'Hauptgerichte', 'Menüs'],
        ['Eissorten', 'Soßen', 'Eisbecher'],
        ['Wege zum Park', 'Wege zur Schule', 'Gesamtwege'],
      ];
      const [l1, l2, resLabel] = rng.pick(pairs);
      const a = rng.int(2, d === 'leicht' ? 6 : 11);
      const b = rng.int(3, d === 'leicht' ? 7 : 12);
      const ans = a * b;
      return buildRichQuestion({
        expression: `${a} ${l1}  ×  ${b} ${l2}`,
        prompt: `Wie viele verschiedene ${resLabel} lassen sich kombinieren?`,
        correctLabel: `${ans}`,
        wrongLabels: numericDistractors(ans, [a + b, ans + a, Math.max(1, ans - b)], '', 0),
        hint: 'Multipliziere die Anzahlen der Möglichkeiten (Produktregel).',
        explain: `${a} · ${b} = ${ans} Möglichkeiten.`,
        tag: 'Alltag',
        archetype: 'komb-prod2',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: ans},
      });
    },
  },
  {
    archetype: 'komb-prod3',
    build: (rng, d) => {
      const a = rng.int(2, 4);
      const b = rng.int(2, 5);
      const c = rng.int(2, d === 'leicht' ? 3 : 5);
      const ans = a * b * c;
      return buildRichQuestion({
        story: `Ein Menü besteht aus ${a} Vorspeisen, ${b} Hauptgängen und ${c} Desserts.`,
        expression: `${a} · ${b} · ${c}`,
        prompt: 'Wie viele verschiedene Menüs gibt es?',
        correctLabel: `${ans}`,
        wrongLabels: numericDistractors(ans, [a + b + c, a * b + c, ans + b], '', 0),
        hint: 'Multipliziere alle drei Auswahlzahlen miteinander.',
        explain: `${a} · ${b} · ${c} = ${ans} Menüs.`,
        tag: 'Alltag',
        archetype: 'komb-prod3',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: ans},
      });
    },
  },
  {
    archetype: 'komb-pin',
    build: (rng, d) => {
      const digits = rng.pick([3, 4, 5, 6]);
      const noRepeat = d !== 'leicht' && rng.chance(0.5);
      const ans = noRepeat ? digits * (digits - 1) * (digits - 2) : digits ** 3;
      return buildRichQuestion({
        story: `Ein 3-stelliges Zahlenschloss nutzt die Ziffern 1 bis ${digits}.`,
        expression: noRepeat ? '3 Stellen, ohne Wiederholung' : '3 Stellen, mit Wiederholung',
        prompt: 'Wie viele verschiedene Codes sind möglich?',
        correctLabel: `${ans}`,
        wrongLabels: numericDistractors(ans, [noRepeat ? digits ** 3 : digits * (digits - 1) * (digits - 2), digits * 3], '', 0),
        hint: noRepeat ? 'Bei jeder Stelle fällt eine Ziffer weg.' : `Jede der 3 Stellen hat ${digits} Möglichkeiten.`,
        explain: noRepeat
          ? `${digits} · ${digits - 1} · ${digits - 2} = ${ans}.`
          : `${digits} · ${digits} · ${digits} = ${ans}.`,
        tag: 'Rechnen',
        archetype: 'komb-pin',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: ans},
      });
    },
  },
  {
    archetype: 'komb-perm',
    build: (rng, d) => {
      const n = rng.pick(d === 'leicht' ? [3, 4] : [3, 4, 5]);
      const fact = n === 3 ? 6 : n === 4 ? 24 : 120;
      return buildRichQuestion({
        story: `${n} Freunde möchten sich nebeneinander für ein Foto aufstellen.`,
        expression: `${n}! = ?`,
        prompt: 'Wie viele verschiedene Reihenfolgen gibt es?',
        correctLabel: `${fact}`,
        wrongLabels: numericDistractors(fact, [n * n, n * (n - 1), fact + n], '', 0),
        hint: `Rechne ${Array.from({length: n}, (_, i) => n - i).join(' · ')}.`,
        explain: `${n}! = ${fact} Reihenfolgen.`,
        tag: 'Konzept',
        archetype: 'komb-perm',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: fact},
      });
    },
  },
];

const relFreqFactories: ArchetypeFactory[] = [
  {
    archetype: 'stat-relfreq',
    build: (rng, d) => {
      const total = rng.pick([10, 20, 25, 40, 50, 100]);
      const hits = rng.int(2, total - 2);
      const pct = Number(((hits / total) * 100).toFixed(1));
      if (!Number.isInteger(pct) && d === 'leicht') {
        const cleanTotal = 20;
        const cleanHits = rng.int(2, 18);
        const cleanPct = cleanHits * 5;
        return buildRichQuestion({
          expression: `${cleanHits} Treffer bei ${cleanTotal} Würfen`,
          prompt: 'Berechne die relative Häufigkeit in Prozent.',
          correctLabel: `${cleanPct} %`,
          wrongLabels: numericDistractors(cleanPct, [100 - cleanPct, cleanHits, cleanPct + 10], '%', 0),
          hint: 'Relative Häufigkeit = Treffer : Versuche · 100%.',
          explain: `${cleanHits} : ${cleanTotal} · 100% = ${cleanPct}%.`,
          tag: 'Rechnen',
          archetype: 'stat-relfreq',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: cleanPct, unit: '%'},
        });
      }
      return buildRichQuestion({
        expression: `${hits} Treffer bei ${total} Versuchen`,
        prompt: 'Berechne die relative Häufigkeit in Prozent.',
        correctLabel: `${fmtDe(pct, 1)} %`,
        wrongLabels: numericDistractors(pct, [100 - pct, hits, pct + 10], '%', 1),
        hint: 'Relative Häufigkeit = absolute Häufigkeit : Gesamtanzahl · 100%.',
        explain: `${hits} : ${total} · 100% = ${fmtDe(pct, 1)}%.`,
        tag: 'Rechnen',
        archetype: 'stat-relfreq',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: pct, unit: '%', quickKeys: [',']},
      });
    },
  },
  {
    archetype: 'stat-median',
    build: (rng, d) => {
      const len = d === 'leicht' ? 5 : 7;
      const sorted = Array.from({length: len}, () => rng.int(1, 25)).sort((a, b) => a - b);
      const shown = d === 'leicht' ? sorted : rng.shuffle(sorted);
      const median = sorted[Math.floor(len / 2)];
      return buildRichQuestion({
        expression: shown.join(', '),
        prompt: d === 'leicht' ? 'Bestimme den Median (Zentralwert).' : 'Ordne die Daten zuerst und bestimme den Median.',
        correctLabel: `${median}`,
        wrongLabels: numericDistractors(median, [shown[Math.floor(len / 2)], sorted[0], sorted[len - 1]], '', 0),
        hint: 'Sortiere die Zahlen der Größe nach und lies den genau mittleren Wert ab.',
        explain: `Sortiert: ${sorted.join(', ')} → Mitte ist ${median}.`,
        tag: 'Konzept',
        archetype: 'stat-median',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: median},
      });
    },
  },
  {
    archetype: 'stat-range',
    build: (rng, d) => {
      const vals = Array.from({length: 6}, () => rng.int(3, 45));
      const min = Math.min(...vals);
      const max = Math.max(...vals);
      const span = max - min;
      return buildRichQuestion({
        expression: vals.join(', '),
        prompt: 'Berechne die Spannweite der Datenreihe.',
        correctLabel: `${span}`,
        wrongLabels: numericDistractors(span, [max + min, max, span + 3, Math.max(1, span - 3)], '', 0),
        hint: 'Spannweite = Maximum − Minimum.',
        explain: `Maximum ${max} − Minimum ${min} = ${span}.`,
        tag: 'Rechnen',
        archetype: 'stat-range',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: span},
      });
    },
  },
  {
    archetype: 'stat-mean',
    build: (rng, d) => {
      const mean = rng.int(6, d === 'leicht' ? 14 : 25);
      const d1 = rng.int(1, 5);
      const d2 = rng.int(1, 6);
      const vals = rng.shuffle([mean - d1, mean + d1, mean - d2, mean + d2, mean]);
      return buildRichQuestion({
        expression: vals.join(', '),
        prompt: 'Berechne das arithmetische Mittel (Durchschnitt).',
        correctLabel: `${mean}`,
        wrongLabels: numericDistractors(mean, [mean + 1, mean - 1, mean + 2, mean * 5], '', 0),
        hint: 'Addiere alle 5 Werte und teile durch 5.',
        explain: `Summe = ${mean * 5}; ${mean * 5} : 5 = ${mean}.`,
        tag: 'Rechnen',
        archetype: 'stat-mean',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: mean},
      });
    },
  },
];

const singleProbFactories: ArchetypeFactory[] = [
  {
    archetype: 'prob-urn',
    build: (rng, d) => {
      const red = rng.int(1, d === 'leicht' ? 4 : 6);
      const blue = rng.int(2, d === 'leicht' ? 6 : 8);
      const green = d === 'leicht' ? 0 : rng.int(1, 5);
      const total = red + blue + green;
      const correct = fmtFrac(red, total);
      const desc = green > 0 ? `${red} rote, ${blue} blaue und ${green} grüne Kugeln` : `${red} rote und ${blue} blaue Kugeln`;
      return buildRichQuestion({
        story: `In einer Urne liegen ${desc}. Es wird blind eine Kugel gezogen.`,
        expression: 'P(rot) = ?',
        prompt: 'Gib die Wahrscheinlichkeit als gekürzten Bruch an.',
        correctLabel: correct,
        wrongLabels: makeUniqueDistractors(
          correct,
          [fmtFrac(blue, total), fmtFrac(red, Math.max(1, blue + green)), fmtFrac(red + 1, total)],
          (k) => `${red}/${total + k}`,
        ),
        hint: 'Laplace-Regel: günstige Ergebnisse : alle möglichen Ergebnisse.',
        explain: `${red} von ${total} Kugeln sind rot → ${red}/${total} = ${correct}.`,
        tag: 'Rechnen',
        archetype: 'prob-urn',
        difficulty: d,
        rng,
        answerSpec: {kind: 'fraction', numerator: red, denominator: total, quickKeys: ['/']},
      });
    },
  },
  {
    archetype: 'prob-die',
    build: (rng, d) => {
      const events: Array<{label: string; num: number; explain: string}> = [
        {label: 'gerade Zahl', num: 3, explain: 'Günstig: 2, 4, 6 → 3/6 = 1/2.'},
        {label: 'Zahl größer als 4', num: 2, explain: 'Günstig: 5, 6 → 2/6 = 1/3.'},
        {label: 'Zahl größer als 2', num: 4, explain: 'Günstig: 3, 4, 5, 6 → 4/6 = 2/3.'},
        {label: 'Zahl kleiner als 6', num: 5, explain: 'Günstig: 1, 2, 3, 4, 5 → 5/6.'},
        {label: 'durch 3 teilbare Zahl', num: 2, explain: 'Günstig: 3, 6 → 2/6 = 1/3.'},
        {label: 'Primzahl (2, 3 oder 5)', num: 3, explain: 'Günstig: 2, 3, 5 → 3/6 = 1/2.'},
        {label: 'genau eine 6', num: 1, explain: 'Günstig: 6 → 1/6.'},
      ];
      const ev = rng.pick(events);
      const correct = fmtFrac(ev.num, 6);
      return buildRichQuestion({
        story: 'Ein fairer 6-seitiger Würfel wird einmal geworfen.',
        expression: `P(${ev.label})`,
        prompt: 'Wie groß ist die Wahrscheinlichkeit (gekürzt)?',
        correctLabel: correct,
        wrongLabels: makeUniqueDistractors(correct, ['1/6', '1/3', '1/2', '2/3', '5/6'], (k) => `${k}/6`),
        hint: 'Zähle die günstigen Augenzahlen von 1 bis 6 und teile durch 6.',
        explain: ev.explain,
        tag: 'Konzept',
        archetype: 'prob-die',
        difficulty: d,
        rng,
        answerSpec: {kind: 'fraction', numerator: ev.num, denominator: 6, quickKeys: ['/']},
      });
    },
  },
  {
    archetype: 'prob-comp',
    build: (rng, d) => {
      const den = rng.pick([5, 6, 8, 10, 12, 20]);
      const num = rng.int(1, den - 1);
      const comp = den - num;
      const correct = fmtFrac(comp, den);
      return buildRichQuestion({
        story: `Die Wahrscheinlichkeit für einen Gewinn beträgt ${fmtFrac(num, den)}.`,
        expression: `P(kein Gewinn) = 1 − ${fmtFrac(num, den)}`,
        prompt: 'Wie groß ist die Gegenwahrscheinlichkeit?',
        correctLabel: correct,
        wrongLabels: makeUniqueDistractors(
          correct,
          [fmtFrac(num, den), fmtFrac(Math.max(1, comp - 1), den), fmtFrac(1, den)],
          (k) => `${k}/${den}`,
        ),
        hint: 'Ereignis und Gegenereignis ergeben zusammen immer 1.',
        explain: `1 − ${num}/${den} = ${comp}/${den} = ${correct}.`,
        tag: 'Umkehraufgabe',
        archetype: 'prob-comp',
        difficulty: d,
        rng,
        answerSpec: {kind: 'fraction', numerator: comp, denominator: den, quickKeys: ['/']},
      });
    },
  },
  {
    archetype: 'prob-spinner',
    build: (rng, d) => {
      const sectors = rng.pick([4, 5, 8, 10]);
      const win = rng.int(1, sectors - 1);
      const pct = Number(((win / sectors) * 100).toFixed(1));
      return buildRichQuestion({
        story: `Ein Glücksrad hat ${sectors} gleich große Felder, davon sind ${win} goldfarben.`,
        expression: `P(Gold) in %`,
        prompt: 'Wie hoch ist die Gewinnchance in Prozent?',
        correctLabel: `${fmtDe(pct, 1)} %`,
        wrongLabels: numericDistractors(pct, [100 - pct, win * 10, sectors * 10], '%', 1),
        hint: `Rechne ${win} : ${sectors} · 100%.`,
        explain: `${win}/${sectors} = ${fmtDe(pct, 1)}%.`,
        visual: {kind: 'fractionPie', numerator: win, denominator: sectors, hideValueLabel: true},
        tag: 'Grafik',
        archetype: 'prob-spinner',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: pct, unit: '%', quickKeys: [',']},
      });
    },
  },
];

const multiProbFactories: ArchetypeFactory[] = [
  {
    archetype: 'mp-paths',
    build: (rng, d) => {
      const isCoin = rng.chance(0.55);
      const base = isCoin ? 2 : rng.pick([3, 4, 6]);
      const stages = isCoin ? rng.int(2, d === 'leicht' ? 4 : 6) : rng.int(2, base === 6 ? 2 : 3);
      const ans = base ** stages;
      const obj = isCoin ? `${stages} Münzwürfe` : `${stages}× Drehen (${base} Felder)`;
      return buildRichQuestion({
        expression: `${obj}: mögliche Pfade`,
        prompt: 'Wie viele verschiedene Ergebnisfolgen gibt es?',
        correctLabel: `${ans}`,
        wrongLabels: numericDistractors(ans, [base * stages, base ** (stages - 1), ans + base], '', 0),
        hint: `Multipliziere ${base} insgesamt ${stages}-mal mit sich selbst.`,
        explain: `${base}^${stages} = ${ans} Pfade.`,
        tag: 'Konzept',
        archetype: 'mp-paths',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: ans},
      });
    },
  },
  {
    archetype: 'mp-with-replace',
    build: (rng, d) => {
      const red = rng.int(1, 3);
      const blue = rng.int(2, 5);
      const total = red + blue;
      const num = red * red;
      const den = total * total;
      const correct = fmtFrac(num, den);
      return buildRichQuestion({
        story: `Urne mit ${red} roten und ${blue} blauen Kugeln. Es wird 2× MIT Zurücklegen gezogen.`,
        expression: 'P(rot, rot) = ?',
        prompt: 'Berechne die Wahrscheinlichkeit (Pfadregel).',
        correctLabel: correct,
        wrongLabels: makeUniqueDistractors(
          correct,
          [fmtFrac(2 * red, total), fmtFrac(red * Math.max(1, red - 1), total * (total - 1)), fmtFrac(red, total)],
          (k) => `${num}/${den + k}`,
        ),
        hint: 'Entlang eines Pfades werden die Wahrscheinlichkeiten multipliziert!',
        explain: `${red}/${total} · ${red}/${total} = ${num}/${den} = ${correct}.`,
        tag: 'Rechnen',
        archetype: 'mp-with-replace',
        difficulty: d,
        rng,
        answerSpec: {kind: 'fraction', numerator: num, denominator: den, quickKeys: ['/']},
      });
    },
  },
  {
    archetype: 'mp-without-replace',
    build: (rng, d) => {
      const red = rng.int(2, 5);
      const blue = rng.int(2, 5);
      const total = red + blue;
      const num = red * (red - 1);
      const den = total * (total - 1);
      const correct = fmtFrac(num, den);
      return buildRichQuestion({
        story: `Urne mit ${red} roten und ${blue} blauen Kugeln. Es wird 2× OHNE Zurücklegen gezogen.`,
        expression: 'P(rot, rot) = ?',
        prompt: 'Berechne die Wahrscheinlichkeit.',
        correctLabel: correct,
        wrongLabels: makeUniqueDistractors(
          correct,
          [fmtFrac(red * red, total * total), fmtFrac(red, total), fmtFrac(red - 1, total - 1)],
          (k) => `${num}/${den + k}`,
        ),
        hint: 'Beim zweiten Zug liegt eine rote Kugel weniger in der Urne – und eine Kugel weniger insgesamt!',
        explain: `${red}/${total} · ${red - 1}/${total - 1} = ${num}/${den} = ${correct}.`,
        tag: 'Rechnen',
        archetype: 'mp-without-replace',
        difficulty: d,
        rng,
        answerSpec: {kind: 'fraction', numerator: num, denominator: den, quickKeys: ['/']},
      });
    },
  },
  {
    archetype: 'mp-at-least-one',
    build: (rng, d) => {
      const tosses = rng.pick(d === 'leicht' ? [2, 3] : [2, 3, 4]);
      const den = 2 ** tosses;
      const num = den - 1;
      const correct = `${num}/${den}`;
      return buildRichQuestion({
        story: `Eine faire Münze wird ${tosses}-mal geworfen.`,
        expression: 'P(mindestens 1× Kopf)',
        prompt: 'Nutze das Gegenereignis!',
        correctLabel: correct,
        wrongLabels: makeUniqueDistractors(
          correct,
          [`1/${den}`, `${tosses}/${den}`, `1/2`],
          (k) => `${Math.max(1, num - k)}/${den}`,
        ),
        hint: `Gegenereignis ist „keinmal Kopf“ = (1/2)^${tosses} = 1/${den}.`,
        explain: `1 − 1/${den} = ${num}/${den}.`,
        tag: 'Umkehraufgabe',
        archetype: 'mp-at-least-one',
        difficulty: d,
        rng,
        answerSpec: {kind: 'fraction', numerator: num, denominator: den, quickKeys: ['/']},
      });
    },
  },
];

const erwartungswertFactories: ArchetypeFactory[] = [
  {
    archetype: 'ev-dist',
    build: (rng, d) => {
      const p1 = rng.int(1, 6);
      const p2 = rng.int(1, 9 - p1);
      const p3 = 10 - p1 - p2;
      const v1 = rng.pick([0, 1, 2]);
      const v2 = v1 + rng.int(1, 3);
      const v3 = v2 + rng.int(1, 4);
      const ev = Number(((v1 * p1 + v2 * p2 + v3 * p3) / 10).toFixed(2));
      return buildRichQuestion({
        expression: `Werte: ${v1} (${fmtDe(p1 / 10, 1)}) · ${v2} (${fmtDe(p2 / 10, 1)}) · ${v3} (${fmtDe(p3 / 10, 1)})`,
        prompt: 'Berechne den Erwartungswert E(X).',
        correctLabel: fmtDe(ev, 2),
        wrongLabels: numericDistractors(ev, [Number(((v1 + v2 + v3) / 3).toFixed(2)), ev + 0.4, Math.max(0.1, ev - 0.3)], '', 2),
        hint: 'Multipliziere jeden Wert mit seiner Wahrscheinlichkeit und addiere.',
        explain: `${v1}·${fmtDe(p1 / 10, 1)} + ${v2}·${fmtDe(p2 / 10, 1)} + ${v3}·${fmtDe(p3 / 10, 1)} = ${fmtDe(ev, 2)}.`,
        tag: 'Rechnen',
        archetype: 'ev-dist',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: ev, quickKeys: [',']},
      });
    },
  },
  {
    archetype: 'ev-game',
    build: (rng, d) => {
      const fields = rng.pick([4, 5, 8, 10]);
      const prize = fields * rng.pick([0.5, 1, 1.5, 2]);
      const stake = rng.pick([1, 1.5, 2, 2.5, 3]);
      const ev = Number((prize / fields - stake).toFixed(2));
      return buildRichQuestion({
        story: `Ein Glücksspiel kostet ${fmtDe(stake)} € Einsatz. Mit Wahrscheinlichkeit 1/${fields} gewinnst du ${fmtDe(prize)} €, sonst 0 €.`,
        expression: `E = ${fmtDe(prize)} · 1/${fields} − ${fmtDe(stake)}`,
        prompt: 'Wie hoch ist der erwartete Gewinn pro Spiel?',
        correctLabel: fmtUnit(ev, '€'),
        wrongLabels: numericDistractors(ev, [prize / fields, -ev, ev + 0.5, ev - 0.5], '€', 2, true),
        hint: 'Erwartete Auszahlung minus Einsatz.',
        explain: `${fmtDe(prize / fields)} € − ${fmtDe(stake)} € = ${fmtUnit(ev, '€')}.`,
        tag: 'Alltag',
        archetype: 'ev-game',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: ev, unit: '€', quickKeys: ['-', ',']},
      });
    },
  },
  {
    archetype: 'ev-fair',
    build: (rng, d) => {
      const den = rng.pick([4, 5, 6, 8, 10]);
      const stake = rng.pick([0.5, 1, 1.5, 2, 3]);
      const fairPrize = Number((den * stake).toFixed(2));
      return buildRichQuestion({
        story: `Einsatz: ${fmtDe(stake)} €. Die Gewinnchance liegt bei 1/${den}.`,
        expression: `1/${den} · Gewinn = ${fmtDe(stake)} €`,
        prompt: 'Wie hoch muss die Auszahlung sein, damit das Spiel FAIR ist (E = 0)?',
        correctLabel: fmtUnit(fairPrize, '€'),
        wrongLabels: numericDistractors(fairPrize, [fairPrize - stake, fairPrize + stake, fairPrize * 2], '€'),
        hint: 'Bei einem fairen Spiel ist die erwartete Auszahlung gleich dem Einsatz.',
        explain: `Gewinn = ${den} · ${fmtDe(stake)} € = ${fmtUnit(fairPrize, '€')}.`,
        tag: 'Umkehraufgabe',
        archetype: 'ev-fair',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: fairPrize, unit: '€', quickKeys: [',']},
      });
    },
  },
];

// ===========================================================================
// 8. ZINS
// ===========================================================================

const jahreszinsFactories: ArchetypeFactory[] = [
  {
    archetype: 'zins-year-z',
    build: (rng, d) => {
      const k = rng.pick([200, 300, 400, 500, 600, 800, 1000, 1200, 1500, 2000, 2500, 4000]);
      const p = rng.pick(d === 'leicht' ? [2, 3, 4, 5, 10] : [1.5, 2.5, 3, 3.5, 4, 4.5, 6, 7.5, 8]);
      const z = Number(((k * p) / 100).toFixed(2));
      return buildRichQuestion({
        expression: `K = ${k} €,   p = ${fmtDe(p)}%,   t = 1 Jahr`,
        prompt: 'Berechne die Jahreszinsen Z.',
        correctLabel: fmtUnit(z, '€'),
        wrongLabels: numericDistractors(z, [k + z, z * 2, Math.max(1, z / 2), z + 10], '€'),
        hint: 'Z = K · p : 100.',
        explain: `${k} · ${fmtDe(p)} : 100 = ${fmtUnit(z, '€')}.`,
        tag: 'Rechnen',
        archetype: 'zins-year-z',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: z, unit: '€', quickKeys: [',']},
      });
    },
  },
  {
    archetype: 'zins-year-end',
    build: (rng, d) => {
      const k = rng.pick([400, 500, 800, 1000, 1200, 1500, 2000, 3000]);
      const p = rng.pick([2, 3, 4, 5, 6, 8]);
      const end = k + (k * p) / 100;
      return buildRichQuestion({
        story: `Lina legt ${k} € für ein Jahr zu ${p}% Zinsen an.`,
        expression: `K₁ = ${k} € + ${p}%`,
        prompt: 'Wie hoch ist ihr Guthaben am Jahresende?',
        correctLabel: fmtUnit(end, '€'),
        wrongLabels: numericDistractors(end, [(k * p) / 100, k + p, end + 20], '€'),
        hint: 'Berechne die Zinsen und addiere sie zum Startkapital.',
        explain: `Zinsen = ${(k * p) / 100} € → Guthaben = ${k} + ${(k * p) / 100} = ${end} €.`,
        tag: 'Alltag',
        archetype: 'zins-year-end',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: end, unit: '€'},
      });
    },
  },
  {
    archetype: 'zins-year-p',
    build: (rng, d) => {
      const k = rng.pick([500, 800, 1000, 1200, 2000, 2500, 4000]);
      const p = rng.pick([2, 3, 4, 5, 6, 8]);
      const z = (k * p) / 100;
      return buildRichQuestion({
        expression: `K = ${k} €,   Z = ${z} € (pro Jahr)`,
        prompt: 'Wie hoch ist der Zinssatz p%?',
        correctLabel: `${p} %`,
        wrongLabels: numericDistractors(p, [p + 1, Math.max(1, p - 1), p * 2], '%', 0),
        hint: 'Formel: p = Z : K · 100.',
        explain: `${z} : ${k} · 100 = ${p}%.`,
        tag: 'Umkehraufgabe',
        archetype: 'zins-year-p',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: p, unit: '%'},
      });
    },
  },
  {
    archetype: 'zins-year-k',
    build: (rng, d) => {
      const k = rng.pick([400, 500, 600, 800, 1000, 1500, 2000, 3000]);
      const p = rng.pick([2, 4, 5, 6, 8]);
      const z = (k * p) / 100;
      return buildRichQuestion({
        expression: `Z = ${z} €,   p = ${p}% (pro Jahr)`,
        prompt: 'Wie hoch war das angelegte Kapital K?',
        correctLabel: `${k} €`,
        wrongLabels: numericDistractors(k, [k + 200, Math.max(100, k - 200), z * p], '€', 0),
        hint: 'Formel: K = Z : p · 100.',
        explain: `${z} : ${p} · 100 = ${k} €.`,
        tag: 'Umkehraufgabe',
        archetype: 'zins-year-k',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: k, unit: '€'},
      });
    },
  },
];

const monatsTagesZinsFactories: ArchetypeFactory[] = [
  {
    archetype: 'zins-months',
    build: (rng, d) => {
      const k = rng.pick([600, 1200, 1800, 2400, 3600, 4800]);
      const p = rng.pick([2, 3, 4, 5, 6, 8]);
      const m = rng.pick([2, 3, 4, 5, 6, 8, 9, 10]);
      const z = Number((((k * p) / 100) * (m / 12)).toFixed(2));
      return buildRichQuestion({
        expression: `K = ${k} €,   p = ${p}%,   m = ${m} Monate`,
        prompt: 'Berechne die Monatszinsen.',
        correctLabel: fmtUnit(z, '€'),
        wrongLabels: numericDistractors(z, [(k * p) / 100, z * 2, Math.max(1, z / 2)], '€'),
        hint: 'Z = K · (p / 100) · (m / 12).',
        explain: `${k} · ${p}/100 · ${m}/12 = ${fmtUnit(z, '€')}.`,
        tag: 'Rechnen',
        archetype: 'zins-months',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: z, unit: '€', quickKeys: [',']},
      });
    },
  },
  {
    archetype: 'zins-days',
    build: (rng, d) => {
      const k = rng.pick([600, 900, 1200, 1800, 2400, 3600, 7200]);
      const p = rng.pick([2, 3, 4, 5, 6, 9]);
      const days = rng.pick([30, 45, 60, 90, 120, 150, 180, 240]);
      const z = Number((((k * p) / 100) * (days / 360)).toFixed(2));
      return buildRichQuestion({
        expression: `K = ${k} €,   p = ${p}%,   t = ${days} Tage`,
        prompt: 'Berechne die Tageszinsen (Bankjahr = 360 Tage).',
        correctLabel: fmtUnit(z, '€'),
        wrongLabels: numericDistractors(z, [(k * p) / 100, z * 2, Math.max(0.5, z / 2)], '€'),
        hint: 'Z = K · (p / 100) · (t / 360).',
        explain: `${k} · ${p}/100 · ${days}/360 = ${fmtUnit(z, '€')}.`,
        tag: 'Rechnen',
        archetype: 'zins-days',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: z, unit: '€', quickKeys: [',']},
      });
    },
  },
  {
    archetype: 'zins-find-months',
    build: (rng, d) => {
      const k = rng.pick([1200, 2400, 3600]);
      const p = rng.pick([4, 5, 6]);
      const m = rng.pick([2, 3, 4, 6, 8, 9]);
      const z = Number((((k * p) / 100) * (m / 12)).toFixed(2));
      return buildRichQuestion({
        story: `Für ${k} € zu ${p}% Jahreszins erhält man ${fmtDe(z)} € Zinsen.`,
        expression: `m = ? Monate`,
        prompt: 'Wie viele Monate war das Geld angelegt?',
        correctLabel: `${m} Monate`,
        wrongLabels: numericDistractors(m, [m + 2, Math.max(1, m - 2), 12 - m], 'Monate', 0),
        hint: `Berechne erst den Jahreszins (${(k * p) / 100} €) und teile Z dadurch · 12.`,
        explain: `m = (${fmtDe(z)} : ${(k * p) / 100}) · 12 = ${m} Monate.`,
        tag: 'Umkehraufgabe',
        archetype: 'zins-find-months',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: m},
      });
    },
  },
];

const zinseszinsFactories: ArchetypeFactory[] = [
  {
    archetype: 'zz-end',
    build: (rng, d) => {
      const k = rng.pick([500, 1000, 1500, 2000, 4000, 5000]);
      const p = rng.pick(d === 'leicht' ? [2, 4, 5, 10] : [2, 3, 4, 5, 6, 8, 10]);
      const years = d === 'schwer' ? rng.pick([2, 3]) : 2;
      const q = 1 + p / 100;
      const end = Number((k * q ** years).toFixed(2));
      const simple = k + (k * p * years) / 100;
      return buildRichQuestion({
        expression: `K₀ = ${k} €,   p = ${p}%,   n = ${years} Jahre`,
        prompt: 'Berechne das Endkapital mit Zinseszins (auf Cent gerundet).',
        correctLabel: fmtUnit(end, '€', 2),
        wrongLabels: numericDistractors(end, [simple, end + 15, end - 15], '€', 2),
        hint: `Kₙ = K₀ · ${fmtDe(q, 2)}^${years}.`,
        explain: `${k} · ${fmtDe(q, 2)}^${years} = ${fmtUnit(end, '€', 2)}.`,
        tag: 'Rechnen',
        archetype: 'zz-end',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: end, unit: '€', tolerance: 0.05, quickKeys: [',']},
      });
    },
  },
  {
    archetype: 'zz-extra',
    build: (rng, d) => {
      const k = rng.pick([1000, 2000, 4000, 5000, 10000]);
      const p = rng.pick([2, 4, 5, 6, 10]);
      const q = 1 + p / 100;
      const totalInterest = Number((k * q * q - k).toFixed(2));
      const simple = (k * p * 2) / 100;
      return buildRichQuestion({
        story: `${k} € werden 2 Jahre lang zu ${p}% mit Zinseszins angelegt.`,
        expression: `Z_gesamt = K₂ − K₀`,
        prompt: 'Wie viel Euro Zinsen fallen insgesamt an?',
        correctLabel: fmtUnit(totalInterest, '€', 2),
        wrongLabels: numericDistractors(totalInterest, [simple, k + totalInterest, simple / 2], '€', 2),
        hint: 'Zinsen im 2. Jahr werden auch auf die Zinsen des 1. Jahres berechnet!',
        explain: `K₂ = ${fmtDe(k * q * q, 2)} € → Zinsen = ${fmtUnit(totalInterest, '€', 2)}.`,
        tag: 'Alltag',
        archetype: 'zz-extra',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: totalInterest, unit: '€', tolerance: 0.05, quickKeys: [',']},
      });
    },
  },
  {
    archetype: 'zz-factor',
    build: (rng, d) => {
      const p = rng.pick([1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 6.5, 7]);
      const q = Number((1 + p / 100).toFixed(3));
      const k = rng.pick([500, 1200, 2500]);
      const n = rng.int(3, 8);
      const correct = `${k} · ${fmtDe(q, 3)}^${n}`;
      return buildRichQuestion({
        expression: `${k} € zu ${fmtDe(p)}% für ${n} Jahre`,
        prompt: 'Welcher Term berechnet das Endkapital korrekt?',
        correctLabel: correct,
        wrongLabels: [
          `${k} · ${fmtDe(p / 100, 3)}^${n}`,
          `${k} + ${n} · ${fmtDe(p)}%`,
          `${k} · ${fmtDe(1 + p / 10, 2)}^${n}`,
        ],
        hint: 'Zinsfaktor q = 1 + p/100; bei n Jahren potenziert man mit n.',
        explain: `q = 1 + ${fmtDe(p)}/100 = ${fmtDe(q, 3)}, also ${correct}.`,
        tag: 'Konzept',
        archetype: 'zz-factor',
        difficulty: d,
        rng,
        forceChoice: true,
      });
    },
  },
];

// ===========================================================================
// 9. ZUORDNUNG
// ===========================================================================

const zuordIntroFactories: ArchetypeFactory[] = [
  {
    archetype: 'zu-classify',
    build: (rng, d) => {
      const bank: Array<[string, 'proportional' | 'umgekehrt proportional' | 'weder noch', string]> = [
        ['Anzahl gleicher Hefte → Gesamtpreis', 'proportional', 'Doppelt so viele Hefte kosten doppelt so viel.'],
        ['Anzahl Arbeiter → Dauer für dieselbe Mauer', 'umgekehrt proportional', 'Doppelt so viele Arbeiter brauchen halb so lange.'],
        ['Fahrzeit bei konstantem Tempo → Strecke', 'proportional', 'In doppelter Zeit fährt man doppelt so weit.'],
        ['Geschwindigkeit → Fahrzeit für 120 km', 'umgekehrt proportional', 'Doppelt so schnell = halbe Fahrzeit.'],
        ['Alter eines Menschen → Körpergröße', 'weder noch', 'Man wächst nicht unendlich proportional zum Alter.'],
        ['Anzahl Pumpen → Zeit zum Leeren eines Beckens', 'umgekehrt proportional', 'Mehr Pumpen → weniger Zeit (Produkt gleich).'],
        ['Gewicht von Äpfeln → Kaufpreis', 'proportional', 'Doppelte Menge → doppelter Preis.'],
        ['Personenzahl → Kuchenstücke pro Person (1 Kuchen)', 'umgekehrt proportional', 'Mehr Personen → kleinere/weniger Stücke pro Kopf.'],
        ['Schuhgröße → Alter', 'weder noch', 'Kein fester Faktor und kein festes Produkt.'],
      ];
      const [expr, ans, exp] = rng.pick(bank);
      return buildRichQuestion({
        expression: expr,
        prompt: 'Welche Art von Zuordnung liegt vor?',
        correctLabel: ans,
        wrongLabels: ['proportional', 'umgekehrt proportional', 'weder noch', 'quadratisch'].filter((l) => l !== ans),
        hint: '„Je mehr, desto mehr im gleichen Verhältnis“ = proportional; „Je mehr, desto weniger (x·y gleich)“ = antiproportional.',
        explain: exp,
        tag: 'Konzept',
        archetype: 'zu-classify',
        difficulty: d,
        rng,
        forceChoice: true,
      });
    },
  },
  {
    archetype: 'zu-table-type',
    build: (rng, d) => {
      const isProp = rng.chance(0.5);
      if (isProp) {
        const k = rng.int(2, 7);
        const xs = [2, 4, 6];
        const ys = xs.map((x) => x * k);
        return buildRichQuestion({
          expression: `x: ${xs.join(' | ')}   →   y: ${ys.join(' | ')}`,
          prompt: 'Welche Zuordnung zeigt die Wertetabelle?',
          correctLabel: 'proportional (quotientengleich)',
          wrongLabels: ['umgekehrt proportional (produktgleich)', 'weder noch', 'konstant'],
          hint: 'Prüfe, ob y : x oder x · y immer denselben Wert ergibt.',
          explain: `y : x ist immer ${k} → proportional.`,
          tag: 'Konzept',
          archetype: 'zu-table-type',
          difficulty: d,
          rng,
          forceChoice: true,
        });
      }
      const p = rng.pick([24, 36, 48, 60]);
      const xs = p === 36 ? [2, 3, 6] : p === 60 ? [2, 3, 5] : [2, 4, 6];
      const ys = xs.map((x) => p / x);
      return buildRichQuestion({
        expression: `x: ${xs.join(' | ')}   →   y: ${ys.join(' | ')}`,
        prompt: 'Welche Zuordnung zeigt die Wertetabelle?',
        correctLabel: 'umgekehrt proportional (produktgleich)',
        wrongLabels: ['proportional (quotientengleich)', 'weder noch', 'linear steigend'],
        hint: 'Berechne für jedes Paar das Produkt x · y.',
        explain: `x · y ist immer ${p} → umgekehrt proportional.`,
        tag: 'Konzept',
        archetype: 'zu-table-type',
        difficulty: d,
        rng,
        forceChoice: true,
      });
    },
  },
  {
    archetype: 'zu-graph-type',
    build: (rng, d) => {
      const askProp = rng.chance(0.5);
      return buildRichQuestion({
        expression: askProp ? 'Graph einer proportionalen Zuordnung' : 'Graph einer antiproportionalen Zuordnung',
        prompt: 'Wie sieht der Graph im Koordinatensystem aus?',
        correctLabel: askProp ? 'Gerade durch den Ursprung (0 | 0)' : 'Fallende Kurve (Hyperbel)',
        wrongLabels: askProp
          ? ['Fallende Kurve (Hyperbel)', 'Kreis um den Ursprung', 'Waagerechte Linie über der x-Achse']
          : ['Gerade durch den Ursprung (0 | 0)', 'Gerade durch (0 | 1)', 'Senkrechte Linie'],
        hint: askProp ? 'Bei x = 0 ist y = 0.' : 'Die Kurve nähert sich beiden Achsen an, ohne sie zu berühren.',
        explain: askProp
          ? 'Proportionale Zuordnungen bilden immer eine Ursprungsgerade.'
          : 'Umgekehrt proportionale Zuordnungen bilden eine Hyperbel.',
        tag: 'Grafik',
        archetype: 'zu-graph-type',
        difficulty: d,
        rng,
        forceChoice: true,
      });
    },
  },
];

const zuordPropFactories: ArchetypeFactory[] = [
  dreiPropFactory(),
  {
    archetype: 'zup-factor',
    build: (rng, d) => {
      const k = d === 'leicht' ? rng.int(2, 9) : rng.pick([1.5, 2.5, 3.5, 4, 6, 7, 8.5, 12]);
      const x = rng.int(2, 8) * (Number.isInteger(k) ? 1 : 2);
      const y = Number((k * x).toFixed(2));
      return buildRichQuestion({
        expression: `Proportional: x = ${x}   →   y = ${fmtDe(y)}`,
        prompt: 'Berechne den Proportionalitätsfaktor k = y : x.',
        correctLabel: fmtDe(k),
        wrongLabels: numericDistractors(k, [k + 1, Math.max(0.5, k - 1), y - x], ''),
        hint: 'Teile den y-Wert durch den x-Wert.',
        explain: `k = ${fmtDe(y)} : ${x} = ${fmtDe(k)}.`,
        tag: 'Rechnen',
        archetype: 'zup-factor',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: k, prefix: 'k =', quickKeys: [',']},
      });
    },
  },
  {
    archetype: 'zup-table',
    build: (rng, d) => {
      const k = rng.int(2, d === 'leicht' ? 6 : 11);
      const x1 = rng.int(2, 5);
      const x2 = x1 + rng.int(2, 6);
      const y1 = x1 * k;
      const y2 = x2 * k;
      return buildRichQuestion({
        expression: `${x1} → ${y1}   |   ${x2} → ?`,
        prompt: 'Ergänze den fehlenden Wert der proportionalen Zuordnung.',
        correctLabel: `${y2}`,
        wrongLabels: numericDistractors(y2, [y1 + (x2 - x1), y2 + k, Math.max(1, y2 - k)], '', 0),
        hint: `Rechne zuerst auf 1 herunter (${y1} : ${x1} = ${k}).`,
        explain: `1 → ${k}, also ${x2} → ${x2} · ${k} = ${y2}.`,
        tag: 'Rechnen',
        archetype: 'zup-table',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: y2},
      });
    },
  },
];

function dreiPropFactory(): ArchetypeFactory {
  return dreisatzFactories[0];
}

const zuordAntiFactories: ArchetypeFactory[] = [
  {
    archetype: 'zua-workers',
    build: (rng, d) => {
      const total = rng.pick(d === 'leicht' ? [24, 36, 48] : [36, 48, 60, 72, 96, 120]);
      const divs = [2, 3, 4, 5, 6, 8, 9, 10, 12, 15, 16, 20].filter((x) => total % x === 0 && x < total);
      const x1 = rng.pick(divs);
      const x2 = rng.pick(divs.filter((x) => x !== x1));
      const y1 = total / x1;
      const y2 = total / x2;
      const ctx = rng.pick([
        {a: 'Personen', b: 'Tage', verb: 'brauchen für eine Arbeit'},
        {a: 'Pumpen', b: 'Stunden', verb: 'leeren ein Becken in'},
        {a: 'Maschinen', b: 'Stunden', verb: 'erledigen einen Auftrag in'},
        {a: 'Camper', b: 'Tage', verb: 'kommen mit dem Vorrat aus:'},
      ]);
      return buildRichQuestion({
        story: `${x1} ${ctx.a} ${ctx.verb} ${y1} ${ctx.b}.`,
        expression: `${x1} ${ctx.a} → ${y1} ${ctx.b}   |   ${x2} ${ctx.a} → ?`,
        prompt: `Wie viele ${ctx.b} sind es bei ${x2} ${ctx.a}?`,
        correctLabel: `${y2} ${ctx.b}`,
        wrongLabels: numericDistractors(y2, [Math.max(1, Math.round((y1 * x2) / x1)), y2 + 2, Math.max(1, y2 - 2)], ctx.b, 0),
        hint: `Produktgleichheit: ${x1} · ${y1} = ${total}. Teile danach durch ${x2}!`,
        explain: `${x1} · ${y1} = ${total}; ${total} ÷ ${x2} = ${y2} ${ctx.b}.`,
        tag: 'Alltag',
        archetype: 'zua-workers',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: y2},
      });
    },
  },
  {
    archetype: 'zua-speed',
    build: (rng, d) => {
      const dist = rng.pick([120, 180, 240, 360]);
      const speeds = [30, 40, 45, 60, 80, 90, 120].filter((s) => dist % s === 0);
      const v1 = rng.pick(speeds);
      const v2 = rng.pick(speeds.filter((s) => s !== v1));
      const t1 = dist / v1;
      const t2 = dist / v2;
      return buildRichQuestion({
        story: `Ein Auto fährt mit ${v1} km/h und braucht ${t1} Stunden für eine Strecke.`,
        expression: `${v1} km/h → ${t1} h   |   ${v2} km/h → ? h`,
        prompt: `Wie lange dauert dieselbe Strecke bei ${v2} km/h?`,
        correctLabel: `${t2} h`,
        wrongLabels: numericDistractors(t2, [t2 + 1, Math.max(1, t2 - 1), t2 + 2], 'h', 0),
        hint: `Berechne erst die Gesamtstrecke (${v1} · ${t1} km).`,
        explain: `Strecke = ${dist} km; ${dist} ÷ ${v2} = ${t2} h.`,
        tag: 'Alltag',
        archetype: 'zua-speed',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: t2, unit: 'h'},
      });
    },
  },
  {
    archetype: 'zua-const',
    build: (rng, d) => {
      const p = rng.pick([24, 30, 36, 48, 60, 72, 84, 96]);
      const divs = [2, 3, 4, 6, 8, 12].filter((x) => p % x === 0);
      const x1 = rng.pick(divs);
      const x2 = rng.pick(divs.filter((x) => x !== x1));
      const y1 = p / x1;
      const y2 = p / x2;
      return buildRichQuestion({
        expression: `Antiproportional: (${x1} | ${y1})   und   (${x2} | ?)`,
        prompt: 'Berechne den fehlenden y-Wert.',
        correctLabel: `${y2}`,
        wrongLabels: numericDistractors(y2, [p, Math.max(1, Math.round((y1 * x2) / x1)), y2 + 3], '', 0),
        hint: 'Bei antiproportionalen Zuordnungen ist x · y immer gleich.',
        explain: `Gesamtprodukt ${x1} · ${y1} = ${p}; ${p} : ${x2} = ${y2}.`,
        tag: 'Rechnen',
        archetype: 'zua-const',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: y2},
      });
    },
  },
];

// ===========================================================================
// Public dispatcher for all general categories
// ===========================================================================

export function generateGeneralRound(
  category: string,
  item: string,
  difficulty: TaskDifficulty,
  rng: SeededRng,
  count: number,
): MathQuestion[] {
  let factories: readonly ArchetypeFactory[];

  if (category === 'Funktion') {
    if (item.includes('Gleichungssystem')) factories = lgsFactories;
    else if (item.includes('Quadratisch')) factories = quadFunctionFactories;
    else factories = linearFunctionFactories;
  } else if (category === 'Größen') {
    if (item.includes('addieren')) factories = groessenAddFactories;
    else if (item.includes('subtrahieren')) factories = groessenSubFactories;
    else factories = groessenConvertFactories;
  } else if (category === 'Kopfrechnen') {
    if (item.includes('Reihe')) factories = kopfMulFactories(true);
    else if (item.includes('Multiplizieren')) factories = kopfMulFactories(false);
    else if (item.includes('Dividieren')) factories = kopfDivFactories();
    else if (item.includes('Subtrahieren')) factories = kopfSubFactories();
    else if (item.includes('Knobeleien')) factories = knobeleienFactories;
    else factories = kopfAddFactories();
  } else if (category === 'Schriftliches Rechnen') {
    factories = schriftlichFactories;
  } else if (category === 'Potenz') {
    if (item.includes('10er-Potenz')) factories = tenPowerFactories;
    else if (item.includes('Wurzel')) factories = rootFactories;
    else if (item.includes('Rechnen mit Potenzen')) factories = powerRulesFactories;
    else if (item.includes('Wachstum')) factories = expGrowthFactories;
    else if (item.includes('Logarithmus')) factories = logFactories;
    else factories = potenzBasicFactories;
  } else if (category === 'Prozent') {
    if (item.includes('Anschauung')) factories = prozentAnschauungFactories;
    else if (item.includes('Bruch und Prozent')) factories = prozentBruchFactories;
    else if (item.includes('Dreisatz')) factories = dreisatzFactories;
    else if (item.includes('Prozentsatz'))
      factories = [prozentSatzFactory, prozentTextFactories[2], prozentBruchFactories[1]];
    else if (item.includes('Grundwert'))
      factories = [grundwertChangedFactory, grundwertFactory, prozentTextFactories[0], prozentTextFactories[1]];
    else if (item.includes('PW · PS · GW'))
      factories = [prozentWertFactory, prozentSatzFactory, grundwertFactory, grundwertChangedFactory];
    else if (item.includes('Textaufgaben')) factories = prozentTextFactories;
    else factories = [prozentWertFactory, prozentTextFactories[0], prozentTextFactories[1], prozentAnschauungFactories[1]];
  } else if (category === 'Rationale Zahlen') {
    factories = rationalFactories;
  } else if (category === 'Wahrscheinlichkeit') {
    if (item.includes('Kombinieren')) factories = kombFactories;
    else if (item.includes('Relative Häufigkeit')) factories = relFreqFactories;
    else if (item.includes('Mehrstufig')) factories = multiProbFactories;
    else if (item.includes('Erwartungswert')) factories = erwartungswertFactories;
    else factories = singleProbFactories;
  } else if (category === 'Zins') {
    if (item.includes('Zinseszins')) factories = zinseszinsFactories;
    else if (item.includes('Monats') || item.includes('Tages')) factories = monatsTagesZinsFactories;
    else factories = jahreszinsFactories;
  } else if (category === 'Zuordnung') {
    if (item.includes('Einführung')) factories = zuordIntroFactories;
    else if (item.includes('Umgekehrt')) factories = zuordAntiFactories;
    else if (item.includes('Gemischt'))
      factories = [...zuordPropFactories.slice(0, 2), ...zuordAntiFactories.slice(0, 2), zuordIntroFactories[0]];
    else factories = zuordPropFactories;
  } else {
    factories = kopfAddFactories();
  }

  return assembleDiverseRound(factories, count, rng, difficulty);
}
