import type {MathQuestion, TaskDifficulty} from '../../types/math';
import {
  assembleDiverseRound,
  buildRichQuestion,
  fmtDe,
  fmtUnit,
  gcd,
  lcm,
  numericDistractors,
  simplifyFraction,
  type ArchetypeFactory,
  type SeededRng,
} from '../../utils/taskEngine';

const fStr = (n: number, d: number): string => {
  const [sn, sd] = simplifyFraction(n, d);
  return sd === 1 ? `${sn}` : `${sn}/${sd}`;
};

const rawF = (n: number, d: number): string => `${n}/${d}`;

function fracDistractors(
  correctN: number,
  correctD: number,
  candidates: Array<[number, number]>,
  simplify = true,
): string[] {
  const format = simplify ? fStr : rawF;
  const target = format(correctN, correctD);
  const out: string[] = [];
  const seen = new Set<string>([target]);
  for (const [n, d] of candidates) {
    if (d <= 0 || n < 0) continue;
    const s = format(n, d);
    if (!seen.has(s)) {
      seen.add(s);
      out.push(s);
    }
    if (out.length === 3) break;
  }
  let k = 1;
  while (out.length < 3 && k < 20) {
    const s = format(Math.max(1, correctN + k), correctD);
    if (!seen.has(s)) {
      seen.add(s);
      out.push(s);
    }
    k++;
  }
  return out;
}

function scaleInt(d: TaskDifficulty, rng: SeededRng, lo: [number, number, number], hi: [number, number, number]): number {
  const idx = d === 'leicht' ? 0 : d === 'mittel' ? 1 : 2;
  return rng.int(lo[idx], hi[idx]);
}

function digitSum(n: number): number {
  return String(Math.abs(n))
    .split('')
    .reduce((acc, ch) => acc + Number(ch), 0);
}

// 1. Teilbarkeit
const teilbarkeitFactories: ArchetypeFactory[] = [
  {
    archetype: 'div-rule-3-9',
    build: (rng, d) => {
      const divisor = d === 'leicht' ? 3 : rng.pick([3, 9]);
      const base = scaleInt(d, rng, [12, 35, 110], [45, 140, 480]) * divisor;
      const w1 = base + 1;
      const w2 = base + 2;
      const w3 = base + (divisor === 9 ? 4 : 5);
      const qSum = digitSum(base);
      return buildRichQuestion({
        expression: `Teilbar durch ${divisor}?`,
        prompt: `Welche Zahl ist ohne Rest durch ${divisor} teilbar?`,
        correctLabel: `${base}`,
        wrongLabels: [`${w1}`, `${w2}`, `${w3}`],
        hint: `Bilde die Quersumme (alle Ziffern addieren) und prüfe, ob sie durch ${divisor} teilbar ist.`,
        explain: `Quersumme von ${base} ist ${qSum}. Da ${qSum} durch ${divisor} teilbar ist, passt ${base}.`,
        steps: [
          {label: 'Regel', math: `Durch ${divisor} teilbar ⇔ Quersumme durch ${divisor} teilbar`},
          {label: 'Quersumme', math: `${String(base).split('').join(' + ')} = ${qSum}`},
          {label: 'Ergebnis', math: `${qSum} : ${divisor} = ${qSum / divisor} → ${base}`},
        ],
        tag: 'Konzept',
        archetype: 'div-rule-3-9',
        difficulty: d,
        rng,
        forceChoice: true,
      });
    },
  },
  {
    archetype: 'div-rule-4-6',
    build: (rng, d) => {
      const mode4 = rng.chance(0.5);
      if (mode4) {
        const prefix = scaleInt(d, rng, [1, 3, 12], [4, 15, 45]);
        const endOk = rng.pick([12, 16, 24, 28, 32, 36, 44, 48, 52, 64, 72, 84, 96]);
        const ok = prefix * 100 + endOk;
        return buildRichQuestion({
          expression: 'Teilbarkeit durch 4',
          prompt: 'Welche Zahl ist ohne Rest durch 4 teilbar?',
          correctLabel: `${ok}`,
          wrongLabels: [`${ok + 2}`, `${ok - 2}`, `${ok + 6}`, `${ok + 1}`],
          hint: 'Prüfe nur die letzten beiden Ziffern auf Teilbarkeit durch 4.',
          explain: `Die Endung ${endOk} ist durch 4 teilbar (${endOk} : 4 = ${endOk / 4}).`,
          tag: 'Rechnen',
          archetype: 'div-rule-4-6',
          difficulty: d,
          rng,
          forceChoice: true,
        });
      }
      const mult = scaleInt(d, rng, [6, 18, 40], [19, 55, 130]);
      const ok = mult * 6;
      return buildRichQuestion({
        expression: 'Teilbarkeit durch 6',
        prompt: 'Welche Zahl ist durch 2 UND durch 3 (also durch 6) teilbar?',
        correctLabel: `${ok}`,
        wrongLabels: [`${ok + 3}`, `${ok + 2}`, `${ok + 4}`],
        hint: 'Die Zahl muss gerade sein UND eine durch 3 teilbare Quersumme haben.',
        explain: `${ok} ist gerade und hat die Quersumme ${digitSum(ok)} (durch 3 teilbar).`,
        tag: 'Vergleich',
        archetype: 'div-rule-4-6',
        difficulty: d,
        rng,
        forceChoice: true,
      });
    },
  },
  {
    archetype: 'div-gcd',
    build: (rng, d) => {
      const g = scaleInt(d, rng, [3, 4, 6], [6, 12, 18]);
      const [p, q] = rng.pick([[2, 3], [3, 4], [3, 5], [2, 5], [4, 5], [5, 7]]);
      const a = g * p;
      const b = g * q;
      return buildRichQuestion({
        expression: `ggT(${a}; ${b})`,
        story: `Für das Schulfest sollen ${a} Äpfel und ${b} Müsliriegel restlos in möglichst viele gleiche Tüten gepackt werden.`,
        prompt: 'Wie viele Tüten lassen sich höchstens packen (ggT)?',
        correctLabel: `${g}`,
        wrongLabels: numericDistractors(g, [g * 2, Math.max(1, Math.floor(g / 2)), p, Math.abs(b - a)], '', 0),
        hint: 'Suche die größte Zahl, die beide Zahlen ohne Rest teilt.',
        explain: `Sowohl ${a} (${p} · ${g}) als auch ${b} (${q} · ${g}) sind durch ${g} teilbar.`,
        steps: [
          {label: 'Aufgabe', math: `ggT(${a}; ${b})`},
          {label: 'Zerlegen', math: `${a} = ${g} · ${p},  ${b} = ${g} · ${q}`},
          {label: 'Ergebnis', math: `ggT = ${g} Tüten`},
        ],
        tag: 'Alltag',
        archetype: 'div-gcd',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: g, placeholder: 'z. B. 6'},
      });
    },
  },
  {
    archetype: 'div-lcm',
    build: (rng, d) => {
      const pairs: Array<[number, number]> =
        d === 'leicht'
          ? [[3, 4], [4, 6], [3, 5], [2, 5]]
          : d === 'mittel'
            ? [[6, 8], [6, 9], [4, 10], [8, 12], [5, 6]]
            : [[8, 14], [12, 15], [9, 12], [10, 14], [12, 18]];
      const [a, b] = rng.pick(pairs);
      const ans = lcm(a, b);
      return buildRichQuestion({
        expression: `kgV(${a}; ${b})`,
        story: `Bus A fährt alle ${a} Minuten, Bus B alle ${b} Minuten. Um 08:00 Uhr starten beide gleichzeitig.`,
        prompt: 'Nach wie vielen Minuten fahren beide wieder gemeinsam ab?',
        correctLabel: fmtUnit(ans, 'min', 0),
        wrongLabels: numericDistractors(ans, [a * b, a + b, gcd(a, b), ans * 2], 'min', 0),
        hint: 'Schreibe die Vielfachen der größeren Zahl auf, bis sie auch durch die kleinere teilbar ist.',
        explain: `Das kleinste gemeinsame Vielfache von ${a} und ${b} ist ${ans} min.`,
        steps: [
          {label: 'Vielfache', math: `${b}, ${b * 2}, ${b * 3}, …`},
          {label: 'Treffer', math: `${ans} = ${ans / a} · ${a} = ${ans / b} · ${b}`},
          {label: 'Ergebnis', math: `nach ${ans} min`},
        ],
        tag: 'Alltag',
        archetype: 'div-lcm',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: ans, unit: 'min', placeholder: 'Minuten'},
      });
    },
  },
  {
    archetype: 'div-missing-digit',
    build: (rng, d) => {
      const mod = d === 'leicht' ? 3 : 9;
      const d1 = rng.int(1, 7);
      const d2 = rng.int(0, 8);
      const d3 = rng.int(1, 8);
      const need = (mod - ((d1 + d2 + d3) % mod)) % mod;
      const ans = need === 0 && mod === 3 ? 3 : need;
      return buildRichQuestion({
        expression: `${d1}${d2}☐${d3}  (teilbar durch ${mod})`,
        prompt: `Welche kleinste Ziffer (1–9) passt in ☐, damit die Zahl durch ${mod} teilbar ist?`,
        correctLabel: `${ans === 0 ? mod : ans}`,
        wrongLabels: numericDistractors(ans === 0 ? mod : ans, [((ans + 1) % 9) || 1, ((ans + 2) % 9) || 2, ((ans + 4) % 9) || 4], '', 0),
        hint: `Addiere ${d1} + ${d2} + ${d3} = ${d1 + d2 + d3} und ergänze bis zur nächsten ${mod}er-Zahl.`,
        explain: `${d1} + ${d2} + ${ans === 0 ? mod : ans} + ${d3} = ${d1 + d2 + d3 + (ans === 0 ? mod : ans)}, teilbar durch ${mod}.`,
        tag: 'Umkehraufgabe',
        archetype: 'div-missing-digit',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: ans === 0 ? mod : ans, placeholder: 'Ziffer'},
      });
    },
  },
  {
    archetype: 'div-prime-error',
    build: (rng, d) => {
      const sample = rng.pick([
        {
          expr: '„51 ist eine Primzahl, weil sie ungerade ist.“',
          ok: 'Falsch: Quersumme 6 → 51 = 3 · 17',
          wrongs: ['Richtig: 51 hat nur 1 und 51 als Teiler', 'Falsch: 51 ist durch 7 teilbar', 'Falsch: Alle Zahlen über 50 sind keine Primzahlen'],
          exp: '5 + 1 = 6 ist durch 3 teilbar, also ist 51 = 3 · 17 keine Primzahl.',
        },
        {
          expr: '„123 ist durch 4 teilbar, weil 12 durch 4 teilbar ist.“',
          ok: 'Falsch: Entscheidend sind die letzten beiden Ziffern (23)',
          wrongs: ['Richtig: 12 : 4 = 3 reicht aus', 'Falsch: Man muss die Quersumme durch 4 teilen', 'Richtig, weil 123 > 100'],
          exp: 'Bei der 4er-Regel zählen nur die letzten zwei Ziffern: 23 ist ungerade.',
        },
        {
          expr: '„1 ist die kleinste Primzahl.“',
          ok: 'Falsch: Die kleinste Primzahl ist 2 (genau 2 Teiler)',
          wrongs: ['Richtig: 1 ist nur durch sich selbst teilbar', 'Falsch: Die kleinste Primzahl ist 3', 'Falsch: Die 0 ist die kleinste Primzahl'],
          exp: 'Eine Primzahl braucht genau zwei verschiedene Teiler; 1 hat nur einen.',
        },
      ]);
      return buildRichQuestion({
        expression: sample.expr,
        prompt: 'Prüfe diese Aussage aus der Klasse:',
        correctLabel: sample.ok,
        wrongLabels: sample.wrongs,
        hint: 'Nutze die exakte Definition bzw. Teilbarkeitsregel.',
        explain: sample.exp,
        tag: 'Fehlersuche',
        archetype: 'div-prime-error',
        difficulty: d,
        rng,
        forceChoice: true,
      });
    },
  },
];

// 2. Bruchregeln
const bruchregelnFactories: ArchetypeFactory[] = [
  {
    archetype: 'br-add-diff',
    build: (rng, d) => {
      const pairs: Array<[number, number]> =
        d === 'leicht' ? [[2, 4], [3, 6], [4, 8], [2, 6]] : d === 'mittel' ? [[2, 3], [3, 4], [4, 6], [2, 5]] : [[4, 9], [6, 8], [5, 6], [3, 8]];
      const [d1, d2] = rng.pick(pairs);
      const n1 = rng.int(1, d1 - 1);
      const n2 = rng.int(1, d2 - 1);
      const cd = lcm(d1, d2);
      const num = n1 * (cd / d1) + n2 * (cd / d2);
      const [sn, sd] = simplifyFraction(num, cd);
      return buildRichQuestion({
        expression: `${n1}/${d1} + ${n2}/${d2}`,
        prompt: 'Addiere die Brüche und kürze vollständig.',
        correctLabel: fStr(sn, sd),
        wrongLabels: fracDistractors(sn, sd, [[n1 + n2, d1 + d2], [n1 + n2, cd], [Math.abs(n1 * (cd / d1) - n2 * (cd / d2)), cd], [sn + 1, sd]]),
        hint: `Bringe beide Brüche zuerst auf den Hauptnenner ${cd}.`,
        explain: `${n1 * (cd / d1)}/${cd} + ${n2 * (cd / d2)}/${cd} = ${num}/${cd} = ${fStr(sn, sd)}.`,
        steps: [
          {label: 'Hauptnenner', math: `kgV(${d1}; ${d2}) = ${cd}`},
          {label: 'Erweitern', math: `${n1 * (cd / d1)}/${cd} + ${n2 * (cd / d2)}/${cd}`},
          {label: 'Ergebnis', math: `${num}/${cd}${num !== sn ? ` = ${fStr(sn, sd)}` : ''}`},
        ],
        visual: d === 'leicht' ? {kind: 'fraction', numerator: n1, denominator: d1, secondNumerator: n2, secondDenominator: d2, label: 'Addieren'} : undefined,
        tag: 'Rechnen',
        archetype: 'br-add-diff',
        difficulty: d,
        rng,
        answerSpec: {kind: 'fraction', numerator: sn, denominator: sd, placeholder: 'z. B. 5/6', quickKeys: ['/']},
      });
    },
  },
  {
    archetype: 'br-sub-diff',
    build: (rng, d) => {
      const pairs: Array<[number, number]> =
        d === 'leicht' ? [[2, 4], [3, 6], [4, 8]] : d === 'mittel' ? [[3, 4], [2, 3], [5, 6], [4, 5]] : [[6, 9], [4, 7], [5, 8], [3, 10]];
      const [d1, d2] = rng.pick(pairs);
      const cd = lcm(d1, d2);
      let n1 = rng.int(1, d1 - 1);
      let n2 = rng.int(1, d2 - 1);
      if (n1 * d2 <= n2 * d1) {
        n1 = d1 - 1;
        n2 = 1;
      }
      const num = n1 * (cd / d1) - n2 * (cd / d2);
      const [sn, sd] = simplifyFraction(num, cd);
      return buildRichQuestion({
        expression: `${n1}/${d1} − ${n2}/${d2}`,
        prompt: 'Subtrahiere die Brüche und kürze, falls möglich.',
        correctLabel: fStr(sn, sd),
        wrongLabels: fracDistractors(sn, sd, [[Math.max(1, Math.abs(n1 - n2)), Math.max(1, Math.abs(d1 - d2))], [n1 * (cd / d1) + n2 * (cd / d2), cd], [Math.max(1, Math.abs(n1 - n2)), cd]]),
        hint: `Erweitere beide Brüche auf den Hauptnenner ${cd}.`,
        explain: `${n1 * (cd / d1)}/${cd} − ${n2 * (cd / d2)}/${cd} = ${num}/${cd} = ${fStr(sn, sd)}.`,
        steps: [
          {label: 'Erweitern', math: `${n1 * (cd / d1)}/${cd} − ${n2 * (cd / d2)}/${cd}`},
          {label: 'Subtrahieren', math: `${num}/${cd} = ${fStr(sn, sd)}`},
        ],
        tag: 'Rechnen',
        archetype: 'br-sub-diff',
        difficulty: d,
        rng,
        answerSpec: {kind: 'fraction', numerator: sn, denominator: sd, placeholder: 'z. B. 1/4', quickKeys: ['/']},
      });
    },
  },
  {
    archetype: 'br-mul',
    build: (rng, d) => {
      const d1 = scaleInt(d, rng, [2, 3, 4], [5, 8, 12]);
      const d2 = scaleInt(d, rng, [2, 3, 4], [5, 9, 10]);
      const n1 = rng.int(1, d1 - 1);
      const n2 = rng.int(1, d2 - 1);
      const [sn, sd] = simplifyFraction(n1 * n2, d1 * d2);
      return buildRichQuestion({
        expression: `${n1}/${d1} · ${n2}/${d2}`,
        prompt: 'Multipliziere die Brüche (vollständig gekürzt).',
        correctLabel: fStr(sn, sd),
        wrongLabels: fracDistractors(sn, sd, [[n1 * d2, d1 * n2], [n1 + n2, d1 * d2], [n1 * n2, d1 + d2]]),
        hint: 'Zähler mal Zähler, Nenner mal Nenner — wenn möglich vorher über Kreuz kürzen!',
        explain: `(${n1} · ${n2}) / (${d1} · ${d2}) = ${n1 * n2}/${d1 * d2} = ${fStr(sn, sd)}.`,
        steps: [
          {label: 'Regel', math: `(${n1} · ${n2}) / (${d1} · ${d2})`},
          {label: 'Kürzen', math: `${n1 * n2}/${d1 * d2} = ${fStr(sn, sd)}`},
        ],
        tag: 'Rechnen',
        archetype: 'br-mul',
        difficulty: d,
        rng,
        answerSpec: {kind: 'fraction', numerator: sn, denominator: sd, placeholder: 'z. B. 2/15', quickKeys: ['/']},
      });
    },
  },
  {
    archetype: 'br-div',
    build: (rng, d) => {
      const d1 = scaleInt(d, rng, [2, 3, 4], [5, 8, 10]);
      const d2 = scaleInt(d, rng, [2, 3, 4], [5, 7, 9]);
      const n1 = rng.int(1, d1 - 1);
      const n2 = rng.int(1, d2 - 1);
      const [sn, sd] = simplifyFraction(n1 * d2, d1 * n2);
      return buildRichQuestion({
        expression: `${n1}/${d1} : ${n2}/${d2}`,
        prompt: 'Dividiere durch Multiplizieren mit dem Kehrwert.',
        correctLabel: fStr(sn, sd),
        wrongLabels: fracDistractors(sn, sd, [[n1 * n2, d1 * d2], [d1 * n2, n1 * d2], [n1 * d2, d1 + n2]]),
        hint: `Multipliziere ${n1}/${d1} mit dem Kehrwert ${d2}/${n2}.`,
        explain: `${n1}/${d1} · ${d2}/${n2} = ${n1 * d2}/${d1 * n2} = ${fStr(sn, sd)}.`,
        steps: [
          {label: 'Kehrwert', math: `${n1}/${d1} · ${d2}/${n2}`},
          {label: 'Ergebnis', math: `${n1 * d2}/${d1 * n2} = ${fStr(sn, sd)}`},
        ],
        tag: 'Rechnen',
        archetype: 'br-div',
        difficulty: d,
        rng,
        answerSpec: {kind: 'fraction', numerator: sn, denominator: sd, placeholder: 'z. B. 3/2', quickKeys: ['/']},
      });
    },
  },
  {
    archetype: 'br-alltag-pizza',
    build: (rng, d) => {
      const [n1, d1, n2, d2] = rng.pick([
        [1, 4, 1, 8],
        [1, 3, 1, 6],
        [2, 5, 1, 10],
        [1, 2, 1, 6],
        [3, 8, 1, 4],
      ]);
      const cd = lcm(d1, d2);
      const eaten = n1 * (cd / d1) + n2 * (cd / d2);
      const rest = cd - eaten;
      const [sn, sd] = simplifyFraction(rest, cd);
      return buildRichQuestion({
        expression: `1 − (${n1}/${d1} + ${n2}/${d2})`,
        story: `Mila isst ${n1}/${d1} einer Pizza, Leon isst ${n2}/${d2} derselben Pizza.`,
        prompt: 'Welcher Bruchteil der Pizza bleibt übrig?',
        correctLabel: fStr(sn, sd),
        wrongLabels: fracDistractors(sn, sd, [[eaten, cd], [Math.max(1, cd - n1 - n2), cd], [rest + 1, cd]]),
        hint: `Addiere zuerst ${n1}/${d1} + ${n2}/${d2} und ziehe das Ergebnis von 1 (= ${cd}/${cd}) ab.`,
        explain: `Gegessen: ${eaten}/${cd}. Übrig: ${cd}/${cd} − ${eaten}/${cd} = ${fStr(sn, sd)}.`,
        tag: 'Alltag',
        archetype: 'br-alltag-pizza',
        difficulty: d,
        rng,
        answerSpec: {kind: 'fraction', numerator: sn, denominator: sd, placeholder: 'z. B. 3/8', quickKeys: ['/']},
      });
    },
  },
  {
    archetype: 'br-error-hunt',
    build: (rng, d) => {
      const item = rng.pick([
        {
          expr: 'Lukas rechnet: 1/3 + 1/4 = 2/7',
          ok: 'Nenner dürfen nicht addiert werden — erst Hauptnenner 12 bilden (7/12)',
          wrongs: ['Er hätte 1/7 schreiben müssen', 'Das stimmt, weil 1+1=2 und 3+4=7', 'Er hätte mit dem Kehrwert rechnen müssen'],
          exp: '1/3 + 1/4 = 4/12 + 3/12 = 7/12 (nicht 2/7!).',
        },
        {
          expr: 'Nora rechnet: 2/5 : 3/4 = 6/20 = 3/10',
          ok: 'Sie hat multipliziert statt mit dem Kehrwert 4/3 zu rechnen (8/15)',
          wrongs: ['Sie hat falsch gekürzt', 'Sie hätte den ersten Bruch umdrehen müssen', 'Ihre Rechnung ist korrekt'],
          exp: 'Bei der Division dreht man den zweiten Bruch um: 2/5 · 4/3 = 8/15.',
        },
      ]);
      return buildRichQuestion({
        expression: item.expr,
        prompt: 'Finde den Denkfehler:',
        correctLabel: item.ok,
        wrongLabels: item.wrongs,
        hint: 'Überprüfe die passende Rechenregel für Brüche.',
        explain: item.exp,
        tag: 'Fehlersuche',
        archetype: 'br-error-hunt',
        difficulty: d,
        rng,
        forceChoice: true,
      });
    },
  },
];

// 3. Bruchteile
const bruchteileFactories: ArchetypeFactory[] = [
  {
    archetype: 'bt-pie-read',
    build: (rng, d) => {
      const den = rng.pick(d === 'leicht' ? [4, 5, 6, 8] : [6, 8, 10, 12]);
      const num = rng.int(1, den - 1);
      const [sn, sd] = simplifyFraction(num, den);
      return buildRichQuestion({
        expression: 'Anteil am Kreis',
        prompt: 'Welcher Bruchteil ist eingefärbt? (Gekürzt angeben)',
        correctLabel: fStr(sn, sd),
        wrongLabels: fracDistractors(sn, sd, [[den - num, den], [num, Math.max(1, den - num)], [num + 1, den]]),
        hint: 'Zähle die gefärbten Stücke (Zähler) und alle Stücke insgesamt (Nenner).',
        explain: `${num} von ${den} Stücken sind markiert: ${num}/${den}${num !== sn ? ` = ${fStr(sn, sd)}` : ''}.`,
        visual: {kind: 'fractionPie', numerator: num, denominator: den, hideValueLabel: true},
        tag: 'Grafik',
        archetype: 'bt-pie-read',
        difficulty: d,
        rng,
        answerSpec: {kind: 'fraction', numerator: sn, denominator: sd, placeholder: 'z. B. 3/8', quickKeys: ['/']},
      });
    },
  },
  {
    archetype: 'bt-of-quantity',
    build: (rng, d) => {
      const den = rng.pick(d === 'leicht' ? [2, 3, 4, 5] : d === 'mittel' ? [4, 5, 6, 8] : [6, 8, 9, 12]);
      const num = rng.int(1, den - 1);
      const unitPart = scaleInt(d, rng, [3, 5, 8], [10, 18, 35]);
      const whole = den * unitPart;
      const ans = num * unitPart;
      const unit = rng.pick(['€', 'km', 'g', 'ml']);
      return buildRichQuestion({
        expression: `${num}/${den} von ${whole} ${unit}`,
        prompt: 'Berechne den gesuchten Bruchteil.',
        correctLabel: fmtUnit(ans, unit, 0),
        wrongLabels: numericDistractors(ans, [unitPart, whole - ans, num * den, Math.round((whole * den) / num)], unit, 0),
        hint: `Teile ${whole} zuerst durch ${den}, dann multipliziere mit ${num}.`,
        explain: `${whole} : ${den} = ${unitPart}; ${unitPart} · ${num} = ${ans} ${unit}.`,
        steps: [
          {label: `1/${den} berechnen`, math: `${whole} : ${den} = ${unitPart} ${unit}`},
          {label: `Mit ${num} malnehmen`, math: `${unitPart} · ${num} = ${ans} ${unit}`},
        ],
        tag: 'Rechnen',
        archetype: 'bt-of-quantity',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: ans, unit, placeholder: `Wert in ${unit}`},
      });
    },
  },
  {
    archetype: 'bt-reverse-whole',
    build: (rng, d) => {
      const den = rng.pick(d === 'leicht' ? [3, 4, 5] : [4, 5, 6, 8]);
      const num = rng.int(2, den - 1);
      const unitPart = scaleInt(d, rng, [4, 6, 9], [10, 15, 25]);
      const part = num * unitPart;
      const whole = den * unitPart;
      return buildRichQuestion({
        expression: `${num}/${den} vom Ganzen = ${part} €`,
        story: `Jonas hat ${num}/${den} seines Sparziels erreicht — das sind genau ${part} €.`,
        prompt: 'Wie hoch ist das gesamte Sparziel?',
        correctLabel: fmtUnit(whole, '€', 0),
        wrongLabels: numericDistractors(whole, [Math.round((part * num) / den), part + unitPart, part * den, unitPart], '€', 0),
        hint: `Berechne erst 1/${den} (${part} : ${num}), dann mal ${den}.`,
        explain: `1/${den} sind ${part} : ${num} = ${unitPart} €. Das Ganze: ${unitPart} · ${den} = ${whole} €.`,
        steps: [
          {label: `1/${den} finden`, math: `${part} : ${num} = ${unitPart} €`},
          {label: 'Ganzes (mal Nenner)', math: `${unitPart} · ${den} = ${whole} €`},
        ],
        tag: 'Umkehraufgabe',
        archetype: 'bt-reverse-whole',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: whole, unit: '€', placeholder: 'Euro'},
      });
    },
  },
  {
    archetype: 'bt-bar-rest',
    build: (rng, d) => {
      const den = rng.pick([5, 6, 8, 10, 12]);
      const num = rng.int(1, den - 1);
      const unitPart = rng.int(3, 12);
      const total = den * unitPart;
      const rest = (den - num) * unitPart;
      return buildRichQuestion({
        expression: `${num}/${den} von ${total} min vorbei`,
        story: `Von einem ${total}-Minuten-Film sind bereits ${num}/${den} gelaufen.`,
        prompt: 'Wie viele Minuten dauert der Film noch?',
        correctLabel: fmtUnit(rest, 'min', 0),
        wrongLabels: numericDistractors(rest, [num * unitPart, unitPart, total - num], 'min', 0),
        hint: `Es fehlen noch ${den - num}/${den} des Films.`,
        explain: `Gelaufen: ${num * unitPart} min. Rest: ${total} − ${num * unitPart} = ${rest} min.`,
        visual: {kind: 'fraction', numerator: num, denominator: den, label: 'Gelaufener Anteil'},
        tag: 'Alltag',
        archetype: 'bt-bar-rest',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: rest, unit: 'min', placeholder: 'Minuten'},
      });
    },
  },
  {
    archetype: 'bt-numberline',
    build: (rng, d) => {
      const den = rng.pick(d === 'leicht' ? [4, 5] : [4, 5, 8, 10]);
      const num = rng.int(1, den - 1);
      const [sn, sd] = simplifyFraction(num, den);
      return buildRichQuestion({
        expression: 'Punkt auf dem Zahlenstrahl',
        prompt: 'Welcher Bruch liegt an der markierten Stelle?',
        correctLabel: fStr(sn, sd),
        wrongLabels: fracDistractors(sn, sd, [[den - num, den], [num + 1, den], [Math.max(1, num - 1), den]]),
        hint: `Die Strecke von 0 bis 1 ist in ${den} gleiche Abschnitte geteilt.`,
        explain: `Der Marker steht beim ${num}. von ${den} Teilstrichen: ${num}/${den} = ${fStr(sn, sd)}.`,
        visual: {kind: 'numberLine', min: 0, max: 1, step: 1 / den, marker: num / den, markerLabel: '?'},
        tag: 'Grafik',
        archetype: 'bt-numberline',
        difficulty: d,
        rng,
        answerSpec: {kind: 'fraction', numerator: sn, denominator: sd, placeholder: 'z. B. 3/5', quickKeys: ['/']},
      });
    },
  },
  {
    archetype: 'bt-compare-amount',
    build: (rng, d) => {
      const a = rng.pick([
        {labelA: '2/3 von 18 €', valA: 12, labelB: '3/4 von 20 €', valB: 15},
        {labelA: '3/5 von 25 €', valA: 15, labelB: '2/4 von 28 €', valB: 14},
        {labelA: '5/6 von 24 €', valA: 20, labelB: '3/4 von 24 €', valB: 18},
        {labelA: '2/5 von 30 €', valA: 12, labelB: '1/3 von 36 €', valB: 12},
      ]);
      const diff = Math.abs(a.valA - a.valB);
      const ok =
        a.valA > a.valB
          ? `${a.labelA} (${diff} € mehr)`
          : a.valB > a.valA
            ? `${a.labelB} (${diff} € mehr)`
            : `Beide sind gleich groß (${a.valA} €)`;
      return buildRichQuestion({
        expression: `${a.labelA}  vs.  ${a.labelB}`,
        prompt: 'Welcher Betrag ist größer?',
        correctLabel: ok,
        wrongLabels: [
          `${a.labelA} (${diff + 2} € mehr)`,
          `${a.labelB} (${diff + 3} € mehr)`,
          a.valA === a.valB ? `${a.labelA} (4 € mehr)` : 'Beide sind gleich groß',
          `${a.labelB} (${diff + 1} € mehr)`,
        ],
        hint: 'Rechne beide Geldbeträge getrennt in Euro aus.',
        explain: `${a.labelA} = ${a.valA} € und ${a.labelB} = ${a.valB} €.`,
        tag: 'Vergleich',
        archetype: 'bt-compare-amount',
        difficulty: d,
        rng,
        forceChoice: true,
      });
    },
  },
];

// 4. Erweitern, Kürzen & Gleichnamigmachen
const erweiternFactories: ArchetypeFactory[] = [
  {
    archetype: 'ek-simplify',
    build: (rng, d) => {
      const [sn, sd] = rng.pick([[1, 2], [2, 3], [3, 4], [2, 5], [3, 5], [4, 5], [3, 7], [5, 6], [5, 8]]);
      const factor = scaleInt(d, rng, [2, 3, 5], [5, 8, 12]);
      const n = sn * factor;
      const den = sd * factor;
      return buildRichQuestion({
        expression: `${n}/${den}`,
        prompt: 'Kürze den Bruch so weit wie möglich!',
        correctLabel: `${sn}/${sd}`,
        wrongLabels: fracDistractors(sn, sd, [[sn * 2, sd * 2], [sd, sn], [sn + 1, sd], [n - factor, den - factor]], false),
        hint: `Suche den größten gemeinsamen Teiler von ${n} und ${den} (hier ${factor}).`,
        explain: `${n} : ${factor} = ${sn} und ${den} : ${factor} = ${sd} → ${sn}/${sd}.`,
        steps: [
          {label: 'Kürzungszahl', math: `ggT(${n}; ${den}) = ${factor}`},
          {label: 'Teilen', math: `(${n} : ${factor}) / (${den} : ${factor}) = ${sn}/${sd}`},
        ],
        tag: 'Rechnen',
        archetype: 'ek-simplify',
        difficulty: d,
        rng,
        answerSpec: {kind: 'fraction', numerator: sn, denominator: sd, requireSimplified: true, allowDecimal: false, placeholder: 'z. B. 3/4', quickKeys: ['/']},
      });
    },
  },
  {
    archetype: 'ek-expand',
    build: (rng, d) => {
      const [n, den] = rng.pick([[2, 3], [3, 4], [3, 5], [5, 6], [4, 7], [5, 8]]);
      const k = scaleInt(d, rng, [2, 3, 5], [5, 8, 11]);
      return buildRichQuestion({
        expression: `${n}/${den} = ☐/${den * k}`,
        prompt: 'Welche Zahl gehört in das Kästchen beim Erweitern?',
        correctLabel: `${n * k}`,
        wrongLabels: numericDistractors(n * k, [n + k, n + (den * k - den), den * k - n, n * (k - 1)], '', 0),
        hint: `Der Nenner wurde mit ${k} multipliziert — multipliziere auch den Zähler mit ${k}.`,
        explain: `Erweitert mit ${k}: ${n} · ${k} = ${n * k}, also ${n * k}/${den * k}.`,
        tag: 'Umkehraufgabe',
        archetype: 'ek-expand',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: n * k, placeholder: 'Zähler'},
      });
    },
  },
  {
    archetype: 'ek-common-den',
    build: (rng, d) => {
      const [d1, d2] = rng.pick(d === 'leicht' ? [[2, 6], [3, 4], [4, 8]] : [[4, 6], [6, 8], [6, 9], [8, 12], [9, 12], [10, 15]]);
      const cd = lcm(d1, d2);
      return buildRichQuestion({
        expression: `1/${d1}  und  1/${d2}`,
        prompt: 'Wie lautet der kleinste gemeinsame Hauptnenner?',
        correctLabel: `${cd}`,
        wrongLabels: numericDistractors(cd, [d1 * d2, d1 + d2, gcd(d1, d2), cd * 2], '', 0),
        hint: `Bestimme das kgV(${d1}; ${d2}).`,
        explain: `Der kleinste gemeinsame Nenner von ${d1} und ${d2} ist ${cd}.`,
        tag: 'Konzept',
        archetype: 'ek-common-den',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: cd, placeholder: 'Hauptnenner'},
      });
    },
  },
  {
    archetype: 'ek-compare-vis',
    build: (rng, d) => {
      const pairs: Array<[number, number, number, number]> = [
        [2, 3, 5, 8],
        [3, 4, 5, 6],
        [2, 5, 3, 8],
        [3, 5, 6, 10],
        [4, 6, 5, 9],
      ];
      const [ln, ld, rn, rd] = rng.pick(pairs);
      const cmp = ln * rd === rn * ld ? '=' : ln * rd > rn * ld ? '>' : '<';
      const cd = lcm(ld, rd);
      return buildRichQuestion({
        expression: `${ln}/${ld}  ☐  ${rn}/${rd}`,
        prompt: 'Welches Zeichen gehört in das Kästchen?',
        correctLabel: cmp === '>' ? `${ln}/${ld} > ${rn}/${rd}` : cmp === '<' ? `${ln}/${ld} < ${rn}/${rd}` : `${ln}/${ld} = ${rn}/${rd}`,
        wrongLabels: [
          cmp === '>' ? `${ln}/${ld} < ${rn}/${rd}` : `${ln}/${ld} > ${rn}/${rd}`,
          cmp === '=' ? `${ln}/${ld} < ${rn}/${rd}` : `${ln}/${ld} = ${rn}/${rd}`,
          'Nicht vergleichbar',
        ],
        hint: `Erweitere beide auf den Nenner ${cd} und vergleiche die Zähler.`,
        explain: `${ln * (cd / ld)}/${cd} ${cmp} ${rn * (cd / rd)}/${cd}.`,
        visual: {kind: 'fractionCompare', leftNum: ln, leftDen: ld, rightNum: rn, rightDen: rd},
        tag: 'Vergleich',
        archetype: 'ek-compare-vis',
        difficulty: d,
        rng,
        forceChoice: true,
      });
    },
  },
  {
    archetype: 'ek-find-equivalent',
    build: (rng, d) => {
      const [n, den] = rng.pick([[2, 3], [3, 4], [2, 5], [3, 8], [5, 6]]);
      const k = rng.int(3, 6);
      return buildRichQuestion({
        expression: `Gleichwertig zu ${n}/${den}?`,
        prompt: 'Welcher Bruch hat exakt denselben Wert?',
        correctLabel: `${n * k}/${den * k}`,
        wrongLabels: [`${n + k}/${den + k}`, `${n * k}/${den + k}`, `${n * (k - 1)}/${den * k}`],
        hint: 'Zähler und Nenner müssen mit derselben Zahl multipliziert worden sein.',
        explain: `${n}/${den} erweitert mit ${k} ergibt ${n * k}/${den * k}.`,
        tag: 'Grafik',
        archetype: 'ek-find-equivalent',
        difficulty: d,
        rng,
        forceChoice: true,
      });
    },
  },
  {
    archetype: 'ek-error-add',
    build: (rng, d) =>
      buildRichQuestion({
        expression: 'Tim behauptet: 2/3 = (2+2)/(3+2) = 4/5',
        prompt: 'Warum ist diese „Erweiterung“ falsch?',
        correctLabel: 'Beim Erweitern muss man multiplizieren (· 2 → 4/6), nicht addieren',
        wrongLabels: ['Er hätte +3 rechnen müssen', 'Er hätte nur den Zähler um 2 erhöhen dürfen', 'Tim hat recht, 2/3 und 4/5 sind gleich'],
        hint: 'Vergleiche 2/3 (≈ 0,67) mit 4/5 (= 0,80).',
        explain: 'Addieren verändert das Verhältnis! Nur Multiplizieren (oder Dividieren) erhält den Bruchwert.',
        tag: 'Fehlersuche',
        archetype: 'ek-error-add',
        difficulty: d,
        rng,
        forceChoice: true,
      }),
  },
];

// 5. Echter Bruch
const echterBruchFactories: ArchetypeFactory[] = [
  {
    archetype: 'eb-classify',
    build: (rng, d) => {
      const kind = rng.pick(['echt', 'unecht', 'schein'] as const);
      const den = rng.int(3, 9);
      const num = kind === 'echt' ? rng.int(1, den - 1) : kind === 'schein' ? den * rng.int(2, 4) : den + rng.int(1, den - 1);
      const label = kind === 'echt' ? 'Echter Bruch (< 1)' : kind === 'unecht' ? 'Unechter Bruch (> 1)' : `Scheinbruch (= ${num / den})`;
      return buildRichQuestion({
        expression: `${num}/${den}`,
        prompt: 'Um welche Art von Bruch handelt es sich?',
        correctLabel: label,
        wrongLabels: [
          kind === 'echt' ? 'Unechter Bruch (> 1)' : 'Echter Bruch (< 1)',
          kind === 'schein' ? 'Unechter Bruch ohne ganze Zahl' : `Scheinbruch (= ganze Zahl)`,
          'Stammbruch (= 1/n)',
        ],
        hint: 'Vergleiche Zähler und Nenner: Zähler < Nenner → echter Bruch.',
        explain:
          kind === 'echt'
            ? `${num} < ${den}, also kleiner als 1 (echter Bruch).`
            : kind === 'schein'
              ? `${num} ist ein Vielfaches von ${den}: ${num}/${den} = ${num / den} (Scheinbruch).`
              : `${num} > ${den} und nicht restlos teilbar (unechter Bruch).`,
        tag: 'Konzept',
        archetype: 'eb-classify',
        difficulty: d,
        rng,
        forceChoice: true,
      });
    },
  },
  {
    archetype: 'eb-complement',
    build: (rng, d) => {
      const den = rng.pick(d === 'leicht' ? [4, 5, 6, 8] : [6, 8, 9, 10, 12]);
      const num = rng.int(1, den - 1);
      const [sn, sd] = simplifyFraction(den - num, den);
      return buildRichQuestion({
        expression: `${num}/${den} + ☐ = 1`,
        prompt: 'Welcher Bruch ergänzt zum vollen Ganzen (gekürzt)?',
        correctLabel: fStr(sn, sd),
        wrongLabels: fracDistractors(sn, sd, [[num, den], [den - num + 1, den], [1, den]]),
        hint: `1 entspricht ${den}/${den}.`,
        explain: `${den}/${den} − ${num}/${den} = ${den - num}/${den} = ${fStr(sn, sd)}.`,
        visual: {kind: 'fractionPie', numerator: num, denominator: den},
        tag: 'Grafik',
        archetype: 'eb-complement',
        difficulty: d,
        rng,
        answerSpec: {kind: 'fraction', numerator: sn, denominator: sd, placeholder: 'z. B. 3/8', quickKeys: ['/']},
      });
    },
  },
  {
    archetype: 'eb-compare-one',
    build: (rng, d) => {
      const options = rng.pick([
        {ok: '11/12', wrongs: ['5/6', '7/8', '3/4'], exp: 'Bis 1 fehlt nur 1/12 — das ist das kleinste Stück.'},
        {ok: '9/10', wrongs: ['4/5', '7/8', '5/6'], exp: '1/10 = 0,10 ist kleiner als 1/8 = 0,125, 1/6 ≈ 0,17 und 1/5 = 0,20.'},
        {ok: '7/8', wrongs: ['3/4', '4/5', '2/3'], exp: '1/8 = 0,125 fehlt zu 1 — weniger als 1/5, 1/4 oder 1/3.'},
      ]);
      return buildRichQuestion({
        expression: 'Abstand zur 1',
        prompt: 'Welcher echte Bruch liegt am nächsten bei 1?',
        correctLabel: options.ok,
        wrongLabels: options.wrongs,
        hint: 'Schau, wie klein das fehlende Reststück bis 1 ist!',
        explain: options.exp,
        tag: 'Vergleich',
        archetype: 'eb-compare-one',
        difficulty: d,
        rng,
        forceChoice: true,
      });
    },
  },
  {
    archetype: 'eb-numberline',
    build: (rng, d) => {
      const den = rng.pick([5, 6, 8, 10]);
      const num = rng.int(1, den - 1);
      const [sn, sd] = simplifyFraction(num, den);
      return buildRichQuestion({
        expression: 'Echter Bruch am Zahlenstrahl',
        prompt: 'Lies den echten Bruch ab (0 bis 1).',
        correctLabel: fStr(sn, sd),
        wrongLabels: fracDistractors(sn, sd, [[den - num, den], [den + num, den], [num + 1, den]]),
        hint: `Alle echten Brüche liegen zwischen 0 und 1. Hier gibt es ${den} Abschnitte.`,
        explain: `${num} von ${den} Schritten → ${num}/${den} = ${fStr(sn, sd)}.`,
        visual: {kind: 'numberLine', min: 0, max: 1, step: 1 / den, marker: num / den, markerLabel: '?'},
        tag: 'Grafik',
        archetype: 'eb-numberline',
        difficulty: d,
        rng,
        answerSpec: {kind: 'fraction', numerator: sn, denominator: sd, placeholder: 'z. B. 2/5', quickKeys: ['/']},
      });
    },
  },
  {
    archetype: 'eb-max-numerator',
    build: (rng, d) => {
      const den = scaleInt(d, rng, [5, 9, 15], [10, 18, 36]);
      return buildRichQuestion({
        expression: `☐ / ${den}  <  1`,
        prompt: 'Welcher ist der größte ganze Zähler, damit der Bruch noch ECHT ist?',
        correctLabel: `${den - 1}`,
        wrongLabels: numericDistractors(den - 1, [den, den + 1, Math.floor(den / 2)], '', 0),
        hint: 'Bei einem echten Bruch muss der Zähler echt kleiner als der Nenner sein.',
        explain: `${den - 1}/${den} ist echt (< 1), ab ${den}/${den} = 1 nicht mehr.`,
        tag: 'Umkehraufgabe',
        archetype: 'eb-max-numerator',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: den - 1, placeholder: 'Zähler'},
      });
    },
  },
  {
    archetype: 'eb-alltag-tank',
    build: (rng, d) => {
      const den = rng.pick([4, 5, 8, 10]);
      const filled = rng.int(1, den - 2);
      const cap = den * rng.int(4, 9);
      const missingL = (den - filled) * (cap / den);
      return buildRichQuestion({
        expression: `Tank: ${filled}/${den} von ${cap} L`,
        story: `Ein Wasserkanister fasst ${cap} Liter und ist zu ${filled}/${den} gefüllt.`,
        prompt: 'Wie viele Liter passen noch hinein?',
        correctLabel: fmtUnit(missingL, 'L', 0),
        wrongLabels: numericDistractors(missingL, [filled * (cap / den), cap / den, cap - filled], 'L', 0),
        hint: `Es fehlen noch ${den - filled}/${den} von ${cap} L.`,
        explain: `1/${den} = ${cap / den} L. Noch frei: ${den - filled} · ${cap / den} = ${missingL} L.`,
        tag: 'Alltag',
        archetype: 'eb-alltag-tank',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: missingL, unit: 'L', placeholder: 'Liter'},
      });
    },
  },
];

// 6. Gemischte Zahl
const gemischteZahlFactories: ArchetypeFactory[] = [
  {
    archetype: 'gz-to-improper',
    build: (rng, d) => {
      const whole = scaleInt(d, rng, [1, 2, 3], [3, 5, 8]);
      const den = rng.pick(d === 'leicht' ? [2, 3, 4, 5] : [3, 4, 5, 6, 7, 8]);
      const rem = rng.int(1, den - 1);
      const num = whole * den + rem;
      return buildRichQuestion({
        expression: `${whole} ${rem}/${den}`,
        prompt: 'Wandle die gemischte Zahl in einen unechten Bruch um.',
        correctLabel: `${num}/${den}`,
        wrongLabels: [`${whole + rem}/${den}`, `${whole * rem}/${den}`, `${whole * den + 1 === num ? num + 1 : whole * den + 1}/${den}`],
        hint: `Rechne Ganze · Nenner + Zähler: ${whole} · ${den} + ${rem}.`,
        explain: `${whole} · ${den} + ${rem} = ${num} → ${num}/${den}.`,
        steps: [
          {label: 'Zähler', math: `${whole} · ${den} + ${rem} = ${num}`},
          {label: 'Unechter Bruch', math: `${num}/${den}`},
        ],
        tag: 'Rechnen',
        archetype: 'gz-to-improper',
        difficulty: d,
        rng,
        answerSpec: {kind: 'fraction', numerator: num, denominator: den, allowDecimal: false, placeholder: 'z. B. 11/4', quickKeys: ['/']},
      });
    },
  },
  {
    archetype: 'gz-to-mixed',
    build: (rng, d) => {
      const whole = scaleInt(d, rng, [1, 2, 3], [3, 6, 9]);
      const den = rng.pick([3, 4, 5, 6, 8]);
      const rem = rng.int(1, den - 1);
      const [sr, sd] = simplifyFraction(rem, den);
      const num = whole * den + rem;
      return buildRichQuestion({
        expression: `${num}/${den}`,
        prompt: 'Schreibe als gemischte Zahl (Bruch gekürzt).',
        correctLabel: `${whole} ${sr}/${sd}`,
        wrongLabels: [
          `${whole > 1 ? whole - 1 : whole + 2} ${sr}/${sd}`,
          `${whole + 1} ${sr}/${sd}`,
          `${whole} ${sd - sr !== sr ? sd - sr : 1}/${sd === 2 ? 4 : sd}`,
          `${whole + 2} ${sr}/${sd}`,
        ],
        hint: `Wie oft passt ${den} in ${num}? Der Rest wird der neue Zähler.`,
        explain: `${num} : ${den} = ${whole} Rest ${rem} → ${whole} ${sr}/${sd}.`,
        tag: 'Rechnen',
        archetype: 'gz-to-mixed',
        difficulty: d,
        rng,
        answerSpec: {kind: 'fraction', numerator: num, denominator: den, placeholder: 'z. B. 2 3/4', quickKeys: [' ', '/']},
      });
    },
  },
  {
    archetype: 'gz-add-mixed',
    build: (rng, d) => {
      const den = rng.pick([2, 4, 5, 8]);
      const w1 = rng.int(1, 3);
      const w2 = rng.int(1, 3);
      const r1 = rng.int(1, den - 1);
      const r2 = rng.int(1, den - 1);
      const totalNum = (w1 + w2) * den + r1 + r2;
      const w = Math.floor(totalNum / den);
      const r = totalNum % den;
      const [sr, sd] = simplifyFraction(r, den);
      const label = r === 0 ? `${w} km` : `${w} ${sr}/${sd} km`;
      const wLabel = (whole: number, num: number, d0: number) => {
        const safeW = Math.max(1, whole);
        const safeR = ((num % d0) + d0) % d0;
        if (safeR === 0) return `${safeW} km`;
        const [a, b] = simplifyFraction(safeR, d0);
        return `${safeW} ${a}/${b} km`;
      };
      return buildRichQuestion({
        expression: `${w1} ${r1}/${den} km + ${w2} ${r2}/${den} km`,
        story: `Auf einer Wanderung läuft die Klasse vormittags ${w1} ${r1}/${den} km und nachmittags ${w2} ${r2}/${den} km.`,
        prompt: 'Wie lang ist die gesamte Strecke?',
        correctLabel: label,
        wrongLabels: [
          wLabel(w + 1, r, den),
          wLabel(w, r + 1, den),
          wLabel(Math.max(1, w - 1), r + den - 1, den),
          wLabel(w + 1, r + 1, den),
          wLabel(w + 2, r, den),
        ],
        hint: 'Addiere zuerst die ganzen Kilometer, dann die Bruchteile (Übertrag beachten!).',
        explain: `Ganze: ${w1 + w2}, Brüche: ${r1 + r2}/${den} → zusammen ${label}.`,
        tag: 'Alltag',
        archetype: 'gz-add-mixed',
        difficulty: d,
        rng,
        answerSpec: {kind: 'fraction', numerator: totalNum, denominator: den, unit: 'km', placeholder: 'z. B. 4 1/2', quickKeys: [' ', '/']},
      });
    },
  },
  {
    archetype: 'gz-numberline',
    build: (rng, d) => {
      const den = rng.pick([2, 4, 5]);
      const whole = rng.int(1, 2);
      const rem = rng.int(1, den - 1);
      const val = whole + rem / den;
      const [sr, sd] = simplifyFraction(rem, den);
      return buildRichQuestion({
        expression: 'Zahlenstrahl über 1',
        prompt: 'Welche gemischte Zahl liegt am Marker?',
        correctLabel: `${whole} ${sr}/${sd}`,
        wrongLabels: [
          `${whole > 1 ? whole - 1 : 3} ${sr}/${sd}`,
          `${whole} ${sd - sr !== sr ? sd - sr : 1}/${sd === 2 ? 4 : sd}`,
          `${whole + 1} ${sr}/${sd}`,
          `${whole} ${Math.max(1, sr)}/${sd + 2}`,
        ],
        hint: `Zähle ab ${whole} die Teilschritte (Schrittweite 1/${den}).`,
        explain: `Nach ${whole} folgen ${rem} von ${den} Schritten → ${whole} ${sr}/${sd}.`,
        visual: {kind: 'numberLine', min: 0, max: 3, step: 1 / den, marker: val, markerLabel: '?'},
        tag: 'Grafik',
        archetype: 'gz-numberline',
        difficulty: d,
        rng,
        answerSpec: {kind: 'fraction', numerator: whole * den + rem, denominator: den, placeholder: 'z. B. 1 3/4', quickKeys: [' ', '/']},
      });
    },
  },
  {
    archetype: 'gz-compare',
    build: (rng, d) => {
      const den = rng.pick([3, 4, 5, 6]);
      const w = rng.int(2, 4);
      const r = rng.int(1, den - 1);
      const left = w * den + r;
      const delta = rng.pick([-1, 0, 1]);
      const right = left + delta;
      const sign = delta === 0 ? '=' : delta > 0 ? '<' : '>';
      return buildRichQuestion({
        expression: `${w} ${r}/${den}  ☐  ${right}/${den}`,
        prompt: 'Vergleiche die beiden Zahlen:',
        correctLabel: `${w} ${r}/${den} ${sign} ${right}/${den}`,
        wrongLabels: [
          ...(['<', '=', '>'] as const)
            .filter((s) => s !== sign)
            .map((s) => `${w} ${r}/${den} ${s} ${right}/${den}`),
          'Lässt sich nicht vergleichen',
        ],
        hint: `Wandle ${w} ${r}/${den} in ${den}tel um: ${w} · ${den} + ${r} = ${left}.`,
        explain: `${w} ${r}/${den} = ${left}/${den}, also ${left}/${den} ${sign} ${right}/${den}.`,
        tag: 'Vergleich',
        archetype: 'gz-compare',
        difficulty: d,
        rng,
        forceChoice: true,
      });
    },
  },
  {
    archetype: 'gz-error',
    build: (rng, d) =>
      buildRichQuestion({
        expression: 'Ben schreibt: 2 3/4 = (2 · 3)/4 = 6/4',
        prompt: 'Welcher Fehler ist Ben passiert?',
        correctLabel: 'Er hat Ganze · Zähler gerechnet statt Ganze · Nenner + Zähler (11/4)',
        wrongLabels: ['Er hätte 2 + 3 + 4 = 9/4 rechnen müssen', 'Der Nenner wird 8 statt 4', 'Ben hat richtig gerechnet'],
        hint: '2 Ganze bestehen aus 2 · 4 = 8 Vierteln.',
        explain: '2 3/4 bedeutet 2 + 3/4 = 8/4 + 3/4 = 11/4 (nicht 2 · 3/4!).',
        tag: 'Fehlersuche',
        archetype: 'gz-error',
        difficulty: d,
        rng,
        forceChoice: true,
      }),
  },
];

// 7. Dezimalzahl
const dezimalzahlFactories: ArchetypeFactory[] = [
  {
    archetype: 'dz-frac-to-dec',
    build: (rng, d) => {
      const bank =
        d === 'leicht'
          ? [[1, 2, 0.5], [1, 4, 0.25], [3, 4, 0.75], [1, 5, 0.2], [2, 5, 0.4], [3, 10, 0.3]]
          : d === 'mittel'
            ? [[3, 5, 0.6], [4, 5, 0.8], [1, 8, 0.125], [3, 8, 0.375], [7, 20, 0.35], [9, 25, 0.36]]
            : [[5, 8, 0.625], [7, 8, 0.875], [13, 20, 0.65], [11, 25, 0.44], [3, 40, 0.075], [9, 8, 1.125]];
      const [n, den, val] = rng.pick(bank);
      return buildRichQuestion({
        expression: `${n}/${den}`,
        prompt: 'Wandle den Bruch in eine Dezimalzahl um.',
        correctLabel: fmtDe(val, 3),
        wrongLabels: numericDistractors(val, [Number(`${n}.${den}`), val * 10, val / 10, 1 - val], '', 3),
        hint: 'Erweitere auf 10, 100 oder 1000 — oder teile Zähler durch Nenner.',
        explain: `${n} : ${den} = ${fmtDe(val, 3)}.`,
        tag: 'Rechnen',
        archetype: 'dz-frac-to-dec',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: val, tolerance: 0.002, placeholder: 'z. B. 0,75', quickKeys: [',']},
      });
    },
  },
  {
    archetype: 'dz-dec-to-frac',
    build: (rng, d) => {
      const bank: Array<[number, number, number]> =
        d === 'leicht'
          ? [[0.5, 1, 2], [0.25, 1, 4], [0.75, 3, 4], [0.2, 1, 5], [0.4, 2, 5]]
          : [[0.6, 3, 5], [0.8, 4, 5], [0.15, 3, 20], [0.35, 7, 20], [0.125, 1, 8], [0.45, 9, 20]];
      const [dec, n, den] = rng.pick(bank);
      return buildRichQuestion({
        expression: fmtDe(dec, 3),
        prompt: 'Schreibe als vollständig gekürzten Bruch.',
        correctLabel: `${n}/${den}`,
        wrongLabels: fracDistractors(n, den, [[den, n], [n + 1, den], [Math.round(dec * 100), 100]], false),
        hint: 'Schreibe zuerst als Zehntel, Hundertstel oder Tausendstel und kürze dann.',
        explain: `${fmtDe(dec, 3)} = ${n}/${den}.`,
        tag: 'Rechnen',
        archetype: 'dz-dec-to-frac',
        difficulty: d,
        rng,
        answerSpec: {kind: 'fraction', numerator: n, denominator: den, requireSimplified: true, allowDecimal: false, placeholder: 'z. B. 3/4', quickKeys: ['/']},
      });
    },
  },
  {
    archetype: 'dz-add-sub',
    build: (rng, d) => {
      const p1 = rng.int(12, 65) / 10 + (d === 'leicht' ? 0 : rng.pick([0.05, 0.09, 0.04]));
      const p2 = rng.int(11, 48) / 10 + (d === 'leicht' ? 0 : rng.pick([0.05, 0.06, 0.09]));
      const paid = Math.ceil((p1 + p2) / 5) * 5 + (rng.chance(0.4) ? 5 : 0);
      const sum = Number((p1 + p2).toFixed(2));
      const change = Number((paid - sum).toFixed(2));
      return buildRichQuestion({
        expression: `${paid} € − (${fmtDe(p1, 2)} € + ${fmtDe(p2, 2)} €)`,
        story: `Beim Bäcker kosten zwei Snacks ${fmtDe(p1, 2)} € und ${fmtDe(p2, 2)} €. Du bezahlst mit ${paid} €.`,
        prompt: 'Wie viel Rückgeld bekommst du?',
        correctLabel: fmtUnit(change, '€', 2),
        wrongLabels: numericDistractors(change, [sum, change + 1, Math.max(0.1, change - 0.1), paid - p1], '€', 2),
        hint: 'Schreibe beim Rechnen immer Komma unter Komma!',
        explain: `Summe: ${fmtDe(sum, 2)} €. Rückgeld: ${paid} − ${fmtDe(sum, 2)} = ${fmtDe(change, 2)} €.`,
        tag: 'Alltag',
        archetype: 'dz-add-sub',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: change, tolerance: 0.01, unit: '€', placeholder: 'z. B. 4,25', quickKeys: [',']},
      });
    },
  },
  {
    archetype: 'dz-mul-pow10',
    build: (rng, d) => {
      const base = Number((rng.int(12, 95) / 10 + (d === 'schwer' ? 0.04 : 0)).toFixed(2));
      const factor = rng.pick(d === 'leicht' ? [10, 100] : [10, 100, 1000]);
      const isMul = rng.chance(0.55);
      const ans = isMul ? Number((base * factor).toFixed(4)) : Number((base / factor).toFixed(5));
      return buildRichQuestion({
        expression: `${fmtDe(base, 2)} ${isMul ? '·' : ':'} ${factor}`,
        prompt: 'Verschiebe das Komma passend:',
        correctLabel: fmtDe(ans, 4),
        wrongLabels: numericDistractors(ans, [isMul ? base / factor : base * factor, ans * 10, ans / 10], '', 4),
        hint: `${isMul ? 'Malnehmen' : 'Teilen'} mit ${factor}: Komma um ${String(factor).length - 1} Stellen nach ${isMul ? 'rechts' : 'links'}.`,
        explain: `${fmtDe(base, 2)} ${isMul ? '·' : ':'} ${factor} = ${fmtDe(ans, 4)}.`,
        tag: 'Rechnen',
        archetype: 'dz-mul-pow10',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: ans, tolerance: 0.0005, placeholder: 'Dezimalzahl', quickKeys: [',']},
      });
    },
  },
  {
    archetype: 'dz-numberline',
    build: (rng, d) => {
      const start = rng.int(1, 5);
      const tenths = rng.int(1, 9);
      const val = Number((start + tenths * 0.1).toFixed(1));
      return buildRichQuestion({
        expression: 'Dezimalzahl ablesen',
        prompt: 'Welche Dezimalzahl zeigt der Marker?',
        correctLabel: fmtDe(val, 1),
        wrongLabels: numericDistractors(val, [start + tenths * 0.01, val + 0.1, val - 0.1], '', 2),
        hint: `Zwischen ${start} und ${start + 1} liegen 10 Zehntel (Schrittweite 0,1).`,
        explain: `${start} + ${tenths} · 0,1 = ${fmtDe(val, 1)}.`,
        visual: {kind: 'numberLine', min: start, max: start + 1, step: 0.1, marker: val, markerLabel: '?'},
        tag: 'Grafik',
        archetype: 'dz-numberline',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: val, tolerance: 0.01, placeholder: 'z. B. 2,4', quickKeys: [',']},
      });
    },
  },
  {
    archetype: 'dz-compare',
    build: (rng, d) => {
      const base = rng.int(1, 6);
      const big = `${base},8`;
      const wrongs = [`${base},79`, `${base},095`, `${base},199`];
      return buildRichQuestion({
        expression: 'Größte Dezimalzahl?',
        prompt: 'Welche Dezimalzahl ist am größten?',
        correctLabel: big,
        wrongLabels: wrongs,
        hint: 'Vergleiche stelleweise von links nach rechts — hänge gedanklich Nullen an (z. B. ,800).',
        explain: `${base},8 = ${base},800 ist größer als ${base},790, ${base},199 und ${base},095.`,
        tag: 'Vergleich',
        archetype: 'dz-compare',
        difficulty: d,
        rng,
        forceChoice: true,
      });
    },
  },
];

// 8. Zahlen runden
const rundenFactories: ArchetypeFactory[] = [
  {
    archetype: 'rd-tenth',
    build: (rng, d) => {
      const n = Number((rng.int(1, 25) + rng.int(11, 98) / 100 + (d === 'schwer' ? 0.004 : 0)).toFixed(3));
      const ans = Number(n.toFixed(1));
      return buildRichQuestion({
        expression: `${fmtDe(n, 3)}  (auf Zehntel)`,
        prompt: 'Runde auf eine Nachkommastelle (Zehntel).',
        correctLabel: fmtDe(ans, 1),
        wrongLabels: numericDistractors(ans, [Number((ans + 0.1).toFixed(1)), Math.max(0.1, Number((ans - 0.1).toFixed(1))), Math.round(n)], '', 1),
        hint: 'Schau auf die 2. Nachkommastelle (Hundertstel): ab 5 aufrunden!',
        explain: `${fmtDe(n, 3)} ≈ ${fmtDe(ans, 1)}.`,
        tag: 'Rechnen',
        archetype: 'rd-tenth',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: ans, tolerance: 0.001, placeholder: 'z. B. 4,7', quickKeys: [',']},
      });
    },
  },
  {
    archetype: 'rd-hundredth',
    build: (rng, d) => {
      const n = Number((rng.int(2, 40) + rng.int(105, 994) / 1000).toFixed(3));
      const ans = Number(n.toFixed(2));
      return buildRichQuestion({
        expression: `${fmtDe(n, 3)} €  (auf Cent)`,
        story: 'An der Tankstelle zeigt die Anzeige einen Betrag mit drei Nachkommastellen.',
        prompt: 'Runde kaufmännisch auf ganze Cent (Hundertstel).',
        correctLabel: fmtUnit(ans, '€', 2),
        wrongLabels: numericDistractors(ans, [Number((ans + 0.01).toFixed(2)), Math.max(0.01, Number((ans - 0.01).toFixed(2))), Number(n.toFixed(1))], '€', 2),
        hint: 'Prüfe die 3. Nachkommastelle (Tausendstel).',
        explain: `${fmtDe(n, 3)} € ≈ ${fmtDe(ans, 2)} €.`,
        tag: 'Alltag',
        archetype: 'rd-hundredth',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: ans, tolerance: 0.001, unit: '€', placeholder: 'z. B. 12,48', quickKeys: [',']},
      });
    },
  },
  {
    archetype: 'rd-whole-ten',
    build: (rng, d) => {
      const place = d === 'leicht' ? 10 : rng.pick([10, 100, 1000]);
      const name = place === 10 ? 'Zehner' : place === 100 ? 'Hunderter' : 'Tausender';
      const n = rng.int(place * 2, place * 18) + rng.int(1, place - 1);
      const ans = Math.round(n / place) * place;
      return buildRichQuestion({
        expression: `${n}  (auf ${name})`,
        prompt: `Runde ${n} auf volle ${name}.`,
        correctLabel: `${ans}`,
        wrongLabels: numericDistractors(ans, [ans + place, Math.max(place, ans - place), Math.floor(n / (place / 10)) * (place / 10)], '', 0),
        hint: `Schau auf die Stelle direkt rechts neben dem ${name}.`,
        explain: `${n} ≈ ${ans}.`,
        tag: 'Rechnen',
        archetype: 'rd-whole-ten',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: ans, placeholder: `Volle ${name}`},
      });
    },
  },
  {
    archetype: 'rd-reverse-range',
    build: (rng, d) => {
      const target = rng.int(4, 15) * 10;
      const smallest = target - 5;
      return buildRichQuestion({
        expression: `☐ ≈ ${target}  (auf Zehner gerundet)`,
        prompt: `Welche ist die KLEINSTE ganze Zahl, die auf Zehner gerundet ${target} ergibt?`,
        correctLabel: `${smallest}`,
        wrongLabels: numericDistractors(smallest, [target - 4, target - 6, target + 4, target - 1], '', 0),
        hint: 'Ab der Einerziffer 5 wird aufgerundet!',
        explain: `${smallest} hat eine 5 als Einer → aufgerundet ${target}. ${smallest - 1} würde abgerundet.`,
        tag: 'Umkehraufgabe',
        archetype: 'rd-reverse-range',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: smallest, placeholder: 'Zahl'},
      });
    },
  },
  {
    archetype: 'rd-estimate',
    build: (rng, d) => {
      const count = rng.int(4, 9);
      const eur = rng.int(3, 8);
      const price = eur - 0.01;
      const est = count * eur;
      return buildRichQuestion({
        expression: `${count} · ${fmtDe(price, 2)} €`,
        story: `Im Supermarkt legst du ${count} Packungen für je ${fmtDe(price, 2)} € in den Wagen.`,
        prompt: 'Welcher Überschlag liegt am nächsten?',
        correctLabel: `ca. ${est} €`,
        wrongLabels: [`ca. ${count * (eur - 1)} €`, `ca. ${est + count} €`, `ca. ${Math.round(est / 2)} €`],
        hint: `Runde ${fmtDe(price, 2)} € auf volle ${eur} € auf.`,
        explain: `${count} · ${eur} € = ${est} € (exakt ${fmtDe(count * price, 2)} €).`,
        tag: 'Alltag',
        archetype: 'rd-estimate',
        difficulty: d,
        rng,
        forceChoice: true,
      });
    },
  },
  {
    archetype: 'rd-error',
    build: (rng, d) =>
      buildRichQuestion({
        expression: 'Tom rundet 3,448 auf Zehntel: erst 3,45, dann 3,5',
        prompt: 'Was hat Tom falsch gemacht?',
        correctLabel: 'Man darf nicht schrittweise runden — Hundertstel ist 4, also 3,4',
        wrongLabels: ['3,448 wird auf 3,6 gerundet', 'Bei 8 wird abgerundet', 'Toms Vorgehen ist richtig'],
        hint: 'Beim Runden auf Zehntel zählt NUR die Ziffer an der Hundertstelstelle!',
        explain: 'Die Hundertstelziffer von 3,448 ist 4 (< 5), daher abrunden auf 3,4.',
        tag: 'Fehlersuche',
        archetype: 'rd-error',
        difficulty: d,
        rng,
        forceChoice: true,
      }),
  },
];

// 9. Textaufgaben (Bruch)
const textaufgabenFactories: ArchetypeFactory[] = [
  {
    archetype: 'ta-recipe',
    build: (rng, d) => {
      const [n, den] = rng.pick([[3, 4], [2, 5], [1, 2], [3, 8], [2, 3]]);
      const mult = scaleInt(d, rng, [2, 3, 4], [3, 5, 6]);
      const [sn, sd] = simplifyFraction(n * mult, den);
      return buildRichQuestion({
        expression: `${mult} · ${n}/${den} L`,
        story: `Für einen Kuchen braucht man ${n}/${den} Liter Milch. Für das Schulfest werden ${mult} Kuchen gebacken.`,
        prompt: 'Wie viel Liter Milch werden insgesamt benötigt?',
        correctLabel: `${fStr(sn, sd)} L`,
        wrongLabels: fracDistractors(sn, sd, [[n, den * mult], [n + mult, den], [n * mult, den * mult]]).map((s) => `${s} L`),
        hint: `Multipliziere den Zähler mit ${mult} und kürze.`,
        explain: `${mult} · ${n}/${den} = ${n * mult}/${den} = ${fStr(sn, sd)} L.`,
        tag: 'Alltag',
        archetype: 'ta-recipe',
        difficulty: d,
        rng,
        answerSpec: {kind: 'fraction', numerator: sn, denominator: sd, unit: 'L', placeholder: 'z. B. 9/4', quickKeys: ['/']},
      });
    },
  },
  {
    archetype: 'ta-money-rest',
    build: (rng, d) => {
      const den = rng.pick([4, 5, 6, 8]);
      const spent = rng.int(1, den - 1);
      const step = rng.int(4, 12);
      const budget = den * step;
      const rest = (den - spent) * step;
      return buildRichQuestion({
        expression: `${budget} € · (1 − ${spent}/${den})`,
        story: `Lina hat ${budget} € Taschengeld. Sie gibt ${spent}/${den} davon für ein Buch aus.`,
        prompt: 'Wie viel Euro bleiben ihr noch?',
        correctLabel: fmtUnit(rest, '€', 0),
        wrongLabels: numericDistractors(rest, [spent * step, step, budget - spent], '€', 0),
        hint: `Rechne erst die Ausgaben (${spent}/${den} von ${budget} €) aus.`,
        explain: `Buch: ${spent * step} €. Rest: ${budget} − ${spent * step} = ${rest} €.`,
        tag: 'Alltag',
        archetype: 'ta-money-rest',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: rest, unit: '€', placeholder: 'Euro'},
      });
    },
  },
  {
    archetype: 'ta-travel',
    build: (rng, d) => {
      const total = rng.pick([24, 30, 36, 40, 48, 60]);
      const d1 = 3;
      const d2 = 4;
      const p1 = total / d1;
      const p2 = total / d2;
      const rest = total - p1 - p2;
      if (!Number.isInteger(rest)) {
        const t = 24;
        return buildRichQuestion({
          expression: `${t} km − (1/3 + 1/4)`,
          story: `Eine Radtour ist ${t} km lang. Vormittags fährt die Gruppe 1/3, nach dem Mittagessen 1/4 der Strecke.`,
          prompt: 'Wie viele Kilometer fehlen noch bis zum Ziel?',
          correctLabel: '10 km',
          wrongLabels: ['14 km', '8 km', '12 km'],
          hint: 'Berechne 1/3 von 24 km und 1/4 von 24 km getrennt.',
          explain: '8 km + 6 km = 14 km gefahren → 24 − 14 = 10 km Rest.',
          tag: 'Alltag',
          archetype: 'ta-travel',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: 10, unit: 'km', placeholder: 'km'},
        });
      }
      return buildRichQuestion({
        expression: `${total} km: erst 1/3, dann 1/4`,
        story: `Eine Radtour ist ${total} km lang. Zuerst schafft das Team 1/3, dann 1/4 der Gesamtstrecke.`,
        prompt: 'Wie viele Kilometer liegen noch vor ihnen?',
        correctLabel: fmtUnit(rest, 'km', 0),
        wrongLabels: numericDistractors(rest, [p1 + p2, p1, p2], 'km', 0),
        hint: `1/3 von ${total} km = ${p1} km; 1/4 von ${total} km = ${p2} km.`,
        explain: `Gefahren: ${p1} + ${p2} = ${p1 + p2} km. Rest: ${total} − ${p1 + p2} = ${rest} km.`,
        tag: 'Alltag',
        archetype: 'ta-travel',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: rest, unit: 'km', placeholder: 'km'},
      });
    },
  },
  {
    archetype: 'ta-reverse',
    build: (rng, d) => {
      const den = rng.pick([4, 5, 6, 8]);
      const num = rng.int(2, den - 1);
      const one = rng.int(3, 9);
      const shown = num * one;
      const whole = den * one;
      return buildRichQuestion({
        expression: `${num}/${den} der Klasse = ${shown}`,
        story: `Heute fahren ${shown} Kinder mit dem Fahrrad zur Schule. Das sind genau ${num}/${den} der ganzen Klasse.`,
        prompt: 'Wie viele Kinder sind in der Klasse?',
        correctLabel: `${whole}`,
        wrongLabels: numericDistractors(whole, [Math.round((shown * num) / den), shown + one, shown + den], '', 0),
        hint: `Teile ${shown} durch ${num} (für 1/${den}), dann mal ${den}.`,
        explain: `1/${den} = ${one} Kinder → ${den}/${den} = ${whole} Kinder.`,
        tag: 'Umkehraufgabe',
        archetype: 'ta-reverse',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: whole, placeholder: 'Anzahl'},
      });
    },
  },
  {
    archetype: 'ta-share',
    build: (rng, d) => {
      const glassDen = rng.pick([4, 5, 8]);
      const liters = scaleInt(d, rng, [2, 3, 4], [4, 6, 9]);
      const glasses = liters * glassDen;
      return buildRichQuestion({
        expression: `${liters} L : 1/${glassDen} L`,
        story: `${liters} Liter Apfelsaft werden in Gläser zu je 1/${glassDen} Liter gefüllt.`,
        prompt: 'Wie viele Gläser werden voll?',
        correctLabel: `${glasses}`,
        wrongLabels: numericDistractors(glasses, [liters + glassDen, Math.max(1, Math.round(liters / glassDen)), glasses / 2], '', 0),
        hint: `In jeden Liter passen ${glassDen} Gläser.`,
        explain: `${liters} : 1/${glassDen} = ${liters} · ${glassDen} = ${glasses} Gläser.`,
        tag: 'Alltag',
        archetype: 'ta-share',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: glasses, placeholder: 'Gläser'},
      });
    },
  },
  {
    archetype: 'ta-compare-share',
    build: (rng, d) => {
      const sample = rng.pick([
        {story: 'Amir löst 5 von 8 Aufgaben, Lea löst 3 von 4 Aufgaben.', ok: 'Lea (3/4 = 6/8 > 5/8)', wrongs: ['Amir (5/8 > 3/4)', 'Beide gleich viel', 'Kann man nicht vergleichen'], exp: '3/4 erweitert mit 2 ergibt 6/8; 6/8 > 5/8.'},
        {story: 'Im Korb A sind 2 von 5 Äpfeln rot, in Korb B sind 3 von 6 rot.', ok: 'Korb B (3/6 = 1/2 > 2/5)', wrongs: ['Korb A (2/5 > 3/6)', 'In beiden der gleiche Anteil', 'Korb A, weil 5 < 6'], exp: '2/5 = 0,40 und 3/6 = 0,50.'},
        {story: 'Team Nord trifft 7 von 10 Würfen, Team Süd 13 von 20.', ok: 'Team Nord (7/10 = 14/20 > 13/20)', wrongs: ['Team Süd (13 > 7)', 'Beide treffen gleich gut', 'Team Süd, weil 20 > 10'], exp: '7/10 = 14/20 ist besser als 13/20.'},
      ]);
      return buildRichQuestion({
        expression: 'Anteile vergleichen',
        story: sample.story,
        prompt: 'Wo ist der Anteil größer?',
        correctLabel: sample.ok,
        wrongLabels: sample.wrongs,
        hint: 'Mache beide Brüche gleichnamig.',
        explain: sample.exp,
        tag: 'Vergleich',
        archetype: 'ta-compare-share',
        difficulty: d,
        rng,
        forceChoice: true,
      });
    },
  },
];

export function generateBruchRound(
  item: string,
  difficulty: TaskDifficulty,
  rng: SeededRng,
  count: number,
): MathQuestion[] {
  let factories: ArchetypeFactory[];
  switch (item) {
    case 'Teilbarkeit':
      factories = teilbarkeitFactories;
      break;
    case 'Bruchregeln':
      factories = bruchregelnFactories;
      break;
    case 'Bruchteile':
      factories = bruchteileFactories;
      break;
    case 'Erweitern, Kürzen & Gleichnamigmachen':
      factories = erweiternFactories;
      break;
    case 'Echter Bruch':
      factories = echterBruchFactories;
      break;
    case 'Gemischte Zahl':
      factories = gemischteZahlFactories;
      break;
    case 'Dezimalzahl':
      factories = dezimalzahlFactories;
      break;
    case 'Zahlen runden':
      factories = rundenFactories;
      break;
    case 'Textaufgaben':
      factories = textaufgabenFactories;
      break;
    default:
      factories = bruchregelnFactories;
      break;
  }
  return assembleDiverseRound(factories, count, rng, difficulty);
}
