import type {MathQuestion, TaskDifficulty} from '../../types/math';
import {
  assembleDiverseRound,
  buildRichQuestion,
  fmtDe,
  fmtUnit,
  numericDistractors,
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

function fmtSigned(n: number): string {
  return n < 0 ? `− ${Math.abs(n)}` : `+ ${n}`;
}

// 1. Terme aufstellen
const termeAufstellenFactories: ArchetypeFactory[] = [
  {
    archetype: 'ta-text-to-term',
    build: (rng, d) => {
      const k = scaleInt(d, rng, [2, 3, 4], [4, 6, 9]);
      const add = scaleInt(d, rng, [3, 5, 8], [9, 14, 25]);
      const isSub = rng.chance(0.45);
      const phrase = isSub
        ? `Vervielfache eine Zahl x mit ${k} und subtrahiere ${add}.`
        : `Addiere ${add} zum ${k}-Fachen einer Zahl x.`;
      const ok = isSub ? `${k}x − ${add}` : `${k}x + ${add}`;
      const wrongs = isSub
        ? [`${k}(x − ${add})`, `${add} − ${k}x`, `x/${k} − ${add}`]
        : [`${k}(x + ${add})`, `${k + add}x`, `x + ${k} · ${add}`];
      return buildRichQuestion({
        expression: 'Text → Term',
        story: phrase,
        prompt: 'Welcher Term beschreibt diese Rechenvorschrift?',
        correctLabel: ok,
        wrongLabels: wrongs,
        hint: `„${k}-Faches von x“ bedeutet ${k} · x (kurz ${k}x).`,
        explain: `${k}-Faches von x ist ${k}x, danach ${isSub ? `− ${add}` : `+ ${add}`} → ${ok}.`,
        tag: 'Konzept',
        archetype: 'ta-text-to-term',
        difficulty: d,
        rng,
        answerSpec: {
          kind: 'text',
          accepted: isSub ? [`${k}x-${add}`, `${k}*x-${add}`] : [`${k}x+${add}`, `${add}+${k}x`, `${k}*x+${add}`],
          placeholder: 'z. B. 3x + 5',
          quickKeys: ['x', '+', '−'],
        },
      });
    },
  },
  {
    archetype: 'ta-tarif',
    build: (rng, d) => {
      const base = scaleInt(d, rng, [5, 8, 12], [12, 18, 25]);
      const perUnit = rng.pick(d === 'leicht' ? [2, 3, 4] : [0.2, 0.5, 1.5, 2.5]);
      const unitStr = fmtDe(perUnit, 2);
      const ok = `${base} + ${unitStr}x`;
      return buildRichQuestion({
        expression: `Grundpreis ${base} €, pro GB: ${unitStr} €`,
        story: `Ein Handytarif kostet ${base} € im Monat plus ${unitStr} € für jedes verbrauchte Gigabyte (x).`,
        prompt: 'Welcher Term gibt die monatlichen Gesamtkosten in € an?',
        correctLabel: ok,
        wrongLabels: [`${base}x + ${unitStr}`, `(${base} + ${unitStr}) · x`, `${base} · ${unitStr} · x`],
        hint: 'Die Grundgebühr bleibt fix, nur der GB-Preis wird mit x multipliziert.',
        explain: `Fixkosten ${base} € plus variable Kosten ${unitStr} · x → ${ok}.`,
        tag: 'Alltag',
        archetype: 'ta-tarif',
        difficulty: d,
        rng,
        forceChoice: true,
      });
    },
  },
  {
    archetype: 'ta-geometry',
    build: (rng, d) => {
      const extra = rng.int(2, 8);
      return buildRichQuestion({
        expression: `Rechteck: Breite x, Länge x + ${extra}`,
        story: `Ein Rechteck ist ${extra} cm länger als es breit ist (Breite = x).`,
        prompt: 'Welcher vereinfachte Term beschreibt den Umfang u?',
        correctLabel: `4x + ${2 * extra}`,
        wrongLabels: [`2x + ${extra}`, `4x + ${extra}`, `x² + ${extra}x`],
        hint: 'Umfang u = 2 · Breite + 2 · Länge.',
        explain: `u = 2x + 2(x + ${extra}) = 2x + 2x + ${2 * extra} = 4x + ${2 * extra}.`,
        steps: [
          {label: 'Formel', math: `u = 2 · x + 2 · (x + ${extra})`},
          {label: 'Ausmultiplizieren', math: `u = 2x + 2x + ${2 * extra}`},
          {label: 'Zusammenfassen', math: `u = 4x + ${2 * extra}`},
        ],
        visual: {kind: 'rectangle', widthLabel: `x + ${extra}`, heightLabel: 'x'},
        tag: 'Grafik',
        archetype: 'ta-geometry',
        difficulty: d,
        rng,
        answerSpec: {
          kind: 'text',
          accepted: [`4x+${2 * extra}`, `${2 * extra}+4x`],
          placeholder: 'z. B. 4x + 6',
          quickKeys: ['x', '+'],
        },
      });
    },
  },
  {
    archetype: 'ta-age',
    build: (rng, d) => {
      const diff = rng.int(3, 7);
      return buildRichQuestion({
        expression: `Mia: x Jahre, Bruder: ${diff} Jahre älter`,
        story: `Mia ist x Jahre alt. Ihr Bruder ist ${diff} Jahre älter. Wie alt sind beide zusammen?`,
        prompt: 'Stelle den vereinfachten Term auf:',
        correctLabel: `2x + ${diff}`,
        wrongLabels: [`x + ${diff}`, `2x − ${diff}`, `${diff}x`],
        hint: 'Addiere Mias Alter (x) und das Alter ihres Bruders (x + Differenz).',
        explain: `x + (x + ${diff}) = 2x + ${diff}.`,
        tag: 'Alltag',
        archetype: 'ta-age',
        difficulty: d,
        rng,
        answerSpec: {kind: 'text', accepted: [`2x+${diff}`, `${diff}+2x`], placeholder: 'z. B. 2x + 4', quickKeys: ['x', '+']},
      });
    },
  },
  {
    archetype: 'ta-reverse-meaning',
    build: (rng, d) => {
      const k = rng.int(2, 5);
      const b = rng.int(3, 9);
      return buildRichQuestion({
        expression: `${k} · (x + ${b})`,
        prompt: 'Welche Aussage passt exakt zu diesem Term?',
        correctLabel: `Addiere ${b} zu x und multipliziere die Summe mit ${k}`,
        wrongLabels: [
          `Multipliziere x mit ${k} und addiere dann ${b}`,
          `Addiere ${k} und ${b} und multipliziere mit x`,
          `Subtrahiere ${b} vom ${k}-Fachen von x`,
        ],
        hint: 'Klammern werden immer zuerst gerechnet!',
        explain: `Wegen der Klammer wird erst (x + ${b}) gebildet und danach mit ${k} multipliziert.`,
        tag: 'Umkehraufgabe',
        archetype: 'ta-reverse-meaning',
        difficulty: d,
        rng,
        forceChoice: true,
      });
    },
  },
  {
    archetype: 'ta-error',
    build: (rng, d) => {
      const n = rng.int(3, 6);
      return buildRichQuestion({
        expression: `„Das Doppelte der Summe aus x und ${n}“ → Sam: 2x + ${n}`,
        prompt: 'Welcher Fehler steckt in Sams Term?',
        correctLabel: `Es fehlt die Klammer: 2 · (x + ${n}) = 2x + ${2 * n}`,
        wrongLabels: [`Es müsste x + 2 · ${n} heißen`, `Es müsste 2 + x + ${n} heißen`, 'Sams Term ist richtig'],
        hint: `Soll nur x verdoppelt werden oder die ganze Summe (x + ${n})?`,
        explain: `Das Doppelte der Summe heißt 2 · (x + ${n}) = 2x + ${2 * n}.`,
        tag: 'Fehlersuche',
        archetype: 'ta-error',
        difficulty: d,
        rng,
        forceChoice: true,
      });
    },
  },
];

// 2. Terme berechnen
const termeBerechnenFactories: ArchetypeFactory[] = [
  {
    archetype: 'tb-linear',
    build: (rng, d) => {
      const a = scaleInt(d, rng, [2, 3, 4], [5, 8, 12]);
      const b = scaleInt(d, rng, [2, 4, 7], [9, 15, 25]);
      const x = scaleInt(d, rng, [2, 3, 4], [6, 9, 12]);
      const sub = rng.chance(0.4);
      const ans = sub ? a * x - b : a * x + b;
      return buildRichQuestion({
        expression: `${a}x ${sub ? '−' : '+'} ${b}   für x = ${x}`,
        prompt: 'Setze x ein und berechne den Termwert.',
        correctLabel: `${ans}`,
        wrongLabels: numericDistractors(ans, [sub ? a * x + b : a * x - b, (sub ? a - b : a + b) * x, a + x + b], '', 0, true),
        hint: 'Denke an Punkt-vor-Strich: erst a · x, dann addieren/subtrahieren.',
        explain: `${a} · ${x} ${sub ? '−' : '+'} ${b} = ${a * x} ${sub ? '−' : '+'} ${b} = ${ans}.`,
        tag: 'Rechnen',
        archetype: 'tb-linear',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: ans, placeholder: 'Ergebnis', quickKeys: ['−']},
      });
    },
  },
  {
    archetype: 'tb-negative',
    build: (rng, d) => {
      const a = scaleInt(d, rng, [2, 3, 4], [4, 7, 9]);
      const x = -scaleInt(d, rng, [1, 2, 3], [4, 6, 8]);
      const b = rng.int(4, 18);
      const ans = a * x + b;
      return buildRichQuestion({
        expression: `${a}x + ${b}   für x = ${x}`,
        prompt: 'Achte auf das negative Vorzeichen beim Einsetzen!',
        correctLabel: `${ans}`,
        wrongLabels: numericDistractors(ans, [a * Math.abs(x) + b, -a * Math.abs(x) - b, a + x + b], '', 0, true),
        hint: `Plus mal Minus ergibt Minus: ${a} · (${x}) = ${a * x}.`,
        explain: `${a} · (${x}) + ${b} = ${a * x} + ${b} = ${ans}.`,
        tag: 'Rechnen',
        archetype: 'tb-negative',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: ans, placeholder: 'z. B. −4', quickKeys: ['−']},
      });
    },
  },
  {
    archetype: 'tb-brackets',
    build: (rng, d) => {
      const k = rng.int(2, 6);
      const c = rng.int(2, 7);
      const x = rng.int(2, 8);
      const ans = k * (x + c);
      return buildRichQuestion({
        expression: `${k} · (x + ${c})   für x = ${x}`,
        prompt: 'Berechne den Termwert (Klammer zuerst!).',
        correctLabel: `${ans}`,
        wrongLabels: numericDistractors(ans, [k * x + c, x + k * c, k + x + c], '', 0),
        hint: `Berechne erst (${x} + ${c}) = ${x + c}.`,
        explain: `${k} · (${x} + ${c}) = ${k} · ${x + c} = ${ans}.`,
        tag: 'Rechnen',
        archetype: 'tb-brackets',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: ans, placeholder: 'Termwert'},
      });
    },
  },
  {
    archetype: 'tb-two-vars',
    build: (rng, d) => {
      const a = rng.int(2, 5);
      const b = rng.int(2, 5);
      const x = rng.int(2, 7);
      const y = rng.int(1, 6);
      const ans = a * x - b * y;
      return buildRichQuestion({
        expression: `${a}x − ${b}y   für x = ${x}, y = ${y}`,
        prompt: 'Setze beide Variablen ein.',
        correctLabel: `${ans}`,
        wrongLabels: numericDistractors(ans, [a * x + b * y, a * y - b * x, (a - b) * (x - y)], '', 0, true),
        hint: `Achte darauf, x = ${x} und y = ${y} nicht zu verwechseln.`,
        explain: `${a} · ${x} − ${b} · ${y} = ${a * x} − ${b * y} = ${ans}.`,
        tag: 'Rechnen',
        archetype: 'tb-two-vars',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: ans, placeholder: 'Wert', quickKeys: ['−']},
      });
    },
  },
  {
    archetype: 'tb-square',
    build: (rng, d) => {
      const x = d === 'leicht' ? rng.int(2, 6) : -rng.int(2, 6);
      const add = rng.int(3, 12);
      const ans = x * x + add;
      return buildRichQuestion({
        expression: `x² + ${add}   für x = ${x}`,
        prompt: 'Berechne den Wert mit Potenz.',
        correctLabel: `${ans}`,
        wrongLabels: numericDistractors(ans, [2 * x + add, -(x * x) + add, (x + add) * (x + add)], '', 0, true),
        hint: x < 0 ? `(${x})² = (${x}) · (${x}) = +${x * x}!` : `x² bedeutet x · x (nicht 2 · x).`,
        explain: `(${x})² + ${add} = ${x * x} + ${add} = ${ans}.`,
        tag: 'Konzept',
        archetype: 'tb-square',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: ans, placeholder: 'Wert'},
      });
    },
  },
  {
    archetype: 'tb-alltag-cost',
    build: (rng, d) => {
      const kids = rng.int(3, 7);
      const adults = rng.int(2, 4);
      const pK = 6;
      const pA = 11;
      const total = kids * pK + adults * pA;
      return buildRichQuestion({
        expression: `K = ${pK}k + ${pA}e   (k = ${kids}, e = ${adults})`,
        story: `Im Schwimmbad gilt die Preisformel K = ${pK}k + ${pA}e (k = Kinder, e = Erwachsene). Eine Gruppe hat ${kids} Kinder und ${adults} Erwachsene.`,
        prompt: 'Wie hoch ist der Eintrittspreis insgesamt?',
        correctLabel: fmtUnit(total, '€', 0),
        wrongLabels: numericDistractors(total, [kids * pA + adults * pK, (kids + adults) * pK, (kids + adults) * pA], '€', 0),
        hint: `Setze k = ${kids} und e = ${adults} in die Formel ein.`,
        explain: `${pK} · ${kids} + ${pA} · ${adults} = ${kids * pK} + ${adults * pA} = ${total} €.`,
        tag: 'Alltag',
        archetype: 'tb-alltag-cost',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: total, unit: '€', placeholder: 'Euro'},
      });
    },
  },
];

// 3. Terme vereinfachen
const termeVereinfachenFactories: ArchetypeFactory[] = [
  {
    archetype: 'tv-combine-like',
    build: (rng, d) => {
      const a = scaleInt(d, rng, [2, 3, 5], [6, 9, 14]);
      const b = scaleInt(d, rng, [1, 2, 3], [5, 7, 10]);
      const c1 = rng.int(2, 9);
      const c2 = rng.int(1, 7);
      const xSum = a + b;
      const cSum = c1 - c2;
      const ok = cSum === 0 ? `${xSum}x` : `${xSum}x ${fmtSigned(cSum)}`;
      const wrongs = [
        `${cSum === 0 ? xSum + c1 : xSum + cSum}x`,
        `${a - b === 0 ? xSum + 2 : a - b}x ${fmtSigned(c1 + c2)}`,
        `${xSum}x ${fmtSigned(c1 + c2)}`,
        `${xSum + 1}x ${fmtSigned(cSum === 0 ? c1 : -cSum)}`,
        `${Math.max(1, xSum - 1)}x`,
      ];
      return buildRichQuestion({
        expression: `${a}x + ${c1} + ${b}x − ${c2}`,
        prompt: 'Fasse gleichartige Glieder zusammen.',
        correctLabel: ok,
        wrongLabels: wrongs,
        hint: 'Ordne erst alle x-Glieder zusammen und alle reinen Zahlen zusammen.',
        explain: `(${a} + ${b})x + (${c1} − ${c2}) = ${ok}.`,
        tag: 'Rechnen',
        archetype: 'tv-combine-like',
        difficulty: d,
        rng,
        answerSpec: {
          kind: 'text',
          accepted: cSum === 0 ? [`${xSum}x`] : [`${xSum}x${cSum >= 0 ? '+' : '-'}${Math.abs(cSum)}`],
          placeholder: 'z. B. 7x + 2',
          quickKeys: ['x', '+', '−'],
        },
      });
    },
  },
  {
    archetype: 'tv-minus-bracket',
    build: (rng, d) => {
      const a = rng.int(5, 11);
      const b = rng.int(2, 4);
      const c = rng.int(2, 8);
      const isPlusInside = rng.chance(0.5);
      const resX = a - b;
      const resC = isPlusInside ? -c : c;
      const expr = `${a}x − (${b}x ${isPlusInside ? '+' : '−'} ${c})`;
      const ok = `${resX}x ${fmtSigned(resC)}`;
      return buildRichQuestion({
        expression: expr,
        prompt: 'Löse die Minusklammer auf und vereinfache.',
        correctLabel: ok,
        wrongLabels: [`${resX}x ${fmtSigned(-resC)}`, `${a + b}x ${fmtSigned(resC)}`, `${resX + resC}x`],
        hint: 'Steht ein Minus vor der Klammer, drehen sich ALLE Vorzeichen in der Klammer um!',
        explain: `${a}x − ${b}x ${fmtSigned(resC)} = ${ok}.`,
        steps: [
          {label: 'Klammer auflösen', math: `${a}x − ${b}x ${fmtSigned(resC)}`},
          {label: 'Zusammenfassen', math: ok},
        ],
        tag: 'Rechnen',
        archetype: 'tv-minus-bracket',
        difficulty: d,
        rng,
        answerSpec: {
          kind: 'text',
          accepted: [`${resX}x${resC >= 0 ? '+' : '-'}${Math.abs(resC)}`],
          placeholder: 'z. B. 4x − 3',
          quickKeys: ['x', '+', '−'],
        },
      });
    },
  },
  {
    archetype: 'tv-distribute',
    build: (rng, d) => {
      const k = scaleInt(d, rng, [2, 3, 4], [4, 6, 8]);
      const a = rng.int(2, 5);
      const b = rng.int(1, 6);
      const sub = rng.chance(0.45);
      const ok = `${k * a}x ${sub ? '−' : '+'} ${k * b}`;
      return buildRichQuestion({
        expression: `${k} · (${a}x ${sub ? '−' : '+'} ${b})`,
        prompt: 'Multipliziere die Klammer aus (Distributivgesetz).',
        correctLabel: ok,
        wrongLabels: [
          `${k * a}x ${sub ? '−' : '+'} ${b}`,
          `${k + a}x ${sub ? '−' : '+'} ${k + b}`,
          `${k * a}x ${sub ? '+' : '−'} ${k * b}`,
        ],
        hint: `Multipliziere ${k} mit JEDEM Glied in der Klammer.`,
        explain: `${k} · ${a}x ${sub ? '−' : '+'} ${k} · ${b} = ${ok}.`,
        tag: 'Rechnen',
        archetype: 'tv-distribute',
        difficulty: d,
        rng,
        answerSpec: {
          kind: 'text',
          accepted: [`${k * a}x${sub ? '-' : '+'}${k * b}`],
          placeholder: 'z. B. 6x + 12',
          quickKeys: ['x', '+', '−'],
        },
      });
    },
  },
  {
    archetype: 'tv-double-bracket',
    build: (rng, d) => {
      const a = rng.int(1, d === 'leicht' ? 3 : 6);
      const b = rng.int(1, d === 'leicht' ? 4 : 6);
      const mid = a + b;
      const last = a * b;
      const ok = `x² + ${mid}x + ${last}`;
      return buildRichQuestion({
        expression: `(x + ${a})(x + ${b})`,
        prompt: 'Multipliziere die beiden Klammern aus.',
        correctLabel: ok,
        wrongLabels: [`x² + ${last}`, `x² + ${last}x + ${mid}`, `2x + ${mid}`, `x² + ${mid + 2}x + ${last}`, `x² + ${mid}x + ${last + 2}`],
        hint: 'Jedes Glied der ersten Klammer mit jedem Glied der zweiten Klammer malnehmen.',
        explain: `x² + ${b}x + ${a}x + ${last} = ${ok}.`,
        tag: 'Rechnen',
        archetype: 'tv-double-bracket',
        difficulty: d,
        rng,
        answerSpec: {
          kind: 'text',
          accepted: [`x²+${mid}x+${last}`, `x^2+${mid}x+${last}`],
          placeholder: 'z. B. x² + 5x + 6',
          quickKeys: ['x', '²', '+'],
        },
      });
    },
  },
  {
    archetype: 'tv-factor',
    build: (rng, d) => {
      const g = rng.int(2, 6);
      const a = rng.pick([2, 3, 5]);
      const b = rng.pick([1, 2, 4]);
      const ok = `${g}(${a}x + ${b})`;
      return buildRichQuestion({
        expression: `${g * a}x + ${g * b}`,
        prompt: `Klammere den gemeinsamen Faktor ${g} aus.`,
        correctLabel: ok,
        wrongLabels: [`${g}(${a}x + ${g * b})`, `${g}(${g * a}x + ${b})`, `${g * (a + b)}x`],
        hint: `Teile beide Summanden durch ${g}.`,
        explain: `${g} · ${a}x + ${g} · ${b} = ${ok}.`,
        tag: 'Umkehraufgabe',
        archetype: 'tv-factor',
        difficulty: d,
        rng,
        forceChoice: true,
      });
    },
  },
  {
    archetype: 'tv-error-like',
    build: (rng, d) => {
      const sample = rng.pick([
        {
          expr: 'Hanna schreibt: 3x + 4 = 7x',
          ok: '3x und 4 sind nicht gleichartig — man darf sie nicht addieren',
          wrongs: ['Das Ergebnis ist 7x²', 'Es müsste 12x heißen', 'Hanna hat recht'],
          exp: 'Nur gleichartige Glieder (z. B. 3x + 4x = 7x) dürfen zusammengefasst werden.',
        },
        {
          expr: 'Paul schreibt: 5x − (2x + 3) = 3x + 3',
          ok: 'Vorzeichenfehler in der Minusklammer: es heißt 3x − 3',
          wrongs: ['Es müsste 7x + 3 heißen', 'Die 3 fällt ganz weg', 'Paul hat richtig gerechnet'],
          exp: 'Das Minus vor der Klammer dreht +3 zu −3 um.',
        },
      ]);
      return buildRichQuestion({
        expression: sample.expr,
        prompt: 'Wo liegt der Fehler?',
        correctLabel: sample.ok,
        wrongLabels: sample.wrongs,
        hint: 'Prüfe die Regeln für gleichartige Glieder und Minusklammern.',
        explain: sample.exp,
        tag: 'Fehlersuche',
        archetype: 'tv-error-like',
        difficulty: d,
        rng,
        forceChoice: true,
      });
    },
  },
];

// 4. Gleichung mit einer Unbekannten
const gleichungEineFactories: ArchetypeFactory[] = [
  {
    archetype: 'gl-balance-vis',
    build: (rng, d) => {
      const x = scaleInt(d, rng, [2, 3, 4], [7, 10, 14]);
      const lx = rng.int(2, 4);
      const rx = d === 'leicht' ? 0 : rng.int(1, lx - 1);
      const lc = rng.int(2, 9);
      const rc = (lx - rx) * x + lc;
      const rightStr = rx === 0 ? `${rc}` : `${rx === 1 ? '' : rx}x + ${rc}`;
      return buildRichQuestion({
        expression: `${lx}x + ${lc} = ${rightStr}`,
        prompt: 'Die Waage ist im Gleichgewicht. Welchen Wert hat ein x?',
        correctLabel: `x = ${x}`,
        wrongLabels: numericDistractors(x, [x + 2, Math.max(1, x - 2), rc - lc, Math.round((rc + lc) / Math.max(1, lx - rx))], '', 0).map((s) => `x = ${s}`),
        hint: `Nimm auf beiden Seiten zuerst ${lc} weg${rx > 0 ? ` und ${rx}x` : ''}.`,
        explain: `${lx - rx}x = ${rc - lc}  | : ${lx - rx}  →  x = ${x}.`,
        steps: [
          {label: 'Ordnen', math: `${lx - rx}x = ${rc - lc}`},
          {label: 'Teilen', math: `x = ${rc - lc} : ${lx - rx} = ${x}`},
        ],
        visual: {kind: 'balanceScale', leftX: lx, leftConst: lc, rightX: rx, rightConst: rc, caption: 'Waagen-Modell'},
        tag: 'Grafik',
        archetype: 'gl-balance-vis',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: x, prefix: 'x =', placeholder: 'Zahl'},
      });
    },
  },
  {
    archetype: 'gl-two-step',
    build: (rng, d) => {
      const a = scaleInt(d, rng, [2, 3, 4], [5, 8, 12]);
      const x = d === 'schwer' ? -rng.int(2, 9) : scaleInt(d, rng, [2, 3, 4], [9, 12, 15]);
      const b = rng.int(3, 15);
      const sub = rng.chance(0.5);
      const rhs = sub ? a * x - b : a * x + b;
      return buildRichQuestion({
        expression: `${a}x ${sub ? '−' : '+'} ${b} = ${rhs}`,
        prompt: 'Löse die Gleichung nach x auf.',
        correctLabel: `x = ${x}`,
        wrongLabels: numericDistractors(x, [-x, Math.round((sub ? rhs - b : rhs + b) / a), x + 1, x - 2], '', 0, true).map((s) => `x = ${s}`),
        hint: `Rechne zuerst auf beiden Seiten ${sub ? `+ ${b}` : `− ${b}`}.`,
        explain: `${a}x = ${a * x}  →  x = ${x}.`,
        steps: [
          {label: `| ${sub ? `+ ${b}` : `− ${b}`}`, math: `${a}x = ${a * x}`},
          {label: `| : ${a}`, math: `x = ${x}`},
        ],
        tag: 'Rechnen',
        archetype: 'gl-two-step',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: x, prefix: 'x =', placeholder: 'Wert für x', quickKeys: ['−']},
      });
    },
  },
  {
    archetype: 'gl-both-sides',
    build: (rng, d) => {
      const x = scaleInt(d, rng, [2, 2, -6], [6, 9, 9]) || 3;
      const rx = rng.int(2, 4);
      const diffX = rng.int(2, 5);
      const lx = rx + diffX;
      const lc = rng.int(1, 10);
      const rc = diffX * x - lc;
      return buildRichQuestion({
        expression: `${lx}x − ${lc} = ${rx}x ${fmtSigned(rc)}`,
        prompt: 'Bringe x auf eine Seite und löse die Gleichung.',
        correctLabel: `x = ${x}`,
        wrongLabels: numericDistractors(x, [-x, x + 2, x - 1, Math.round(Math.abs(rc - lc) / diffX)], '', 0, true).map((s) => `x = ${s}`),
        hint: `Subtrahiere ${rx}x und addiere ${lc} auf beiden Seiten.`,
        explain: `${diffX}x = ${rc + lc}  →  x = ${x}.`,
        tag: 'Rechnen',
        archetype: 'gl-both-sides',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: x, prefix: 'x =', placeholder: 'x', quickKeys: ['−']},
      });
    },
  },
  {
    archetype: 'gl-brackets',
    build: (rng, d) => {
      const k = rng.int(2, 5);
      const c = rng.int(2, 6);
      const x = rng.int(2, 9);
      const rhs = k * (x + c);
      return buildRichQuestion({
        expression: `${k}(x + ${c}) = ${rhs}`,
        prompt: 'Löse die Klammergleichung nach x auf.',
        correctLabel: `x = ${x}`,
        wrongLabels: numericDistractors(x, [Math.round((rhs - c) / k), x + c, rhs / k + c], '', 0).map((s) => `x = ${s}`),
        hint: `Du kannst zuerst beide Seiten durch ${k} teilen oder die Klammer ausmultiplizieren.`,
        explain: `x + ${c} = ${rhs / k}  | − ${c}  →  x = ${x}.`,
        steps: [
          {label: `| : ${k}`, math: `x + ${c} = ${rhs / k}`},
          {label: `| − ${c}`, math: `x = ${x}`},
        ],
        tag: 'Rechnen',
        archetype: 'gl-brackets',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: x, prefix: 'x =', placeholder: 'x'},
      });
    },
  },
  {
    archetype: 'gl-alltag-tarif',
    build: (rng, d) => {
      const base = rng.int(8, 15);
      const rate = rng.int(2, 5);
      const x = rng.int(3, 12);
      const total = base + rate * x;
      return buildRichQuestion({
        expression: `${base} + ${rate}x = ${total}`,
        story: `Ein Fahrradverleih verlangt ${base} € Grundgebühr plus ${rate} € pro Stunde. Am Ende zahlst du ${total} €.`,
        prompt: 'Wie viele Stunden (x) war das Fahrrad ausgeliehen?',
        correctLabel: fmtUnit(x, 'h', 0),
        wrongLabels: numericDistractors(x, [Math.round(total / rate), total - base, x + 2], 'h', 0),
        hint: `Ziehe erst die Grundgebühr (${base} €) ab und teile dann durch ${rate} €.`,
        explain: `${total} − ${base} = ${rate * x} €; ${rate * x} : ${rate} = ${x} Stunden.`,
        tag: 'Alltag',
        archetype: 'gl-alltag-tarif',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: x, unit: 'h', placeholder: 'Stunden'},
      });
    },
  },
  {
    archetype: 'gl-error-sign',
    build: (rng, d) =>
      buildRichQuestion({
        expression: '4x − 6 = 14  →  Max: 4x = 8  →  x = 2',
        prompt: 'Welchen Fehler hat Max beim Umformen gemacht?',
        correctLabel: 'Er hat −6 statt +6 gerechnet (richtig: 4x = 20 → x = 5)',
        wrongLabels: ['Er hätte 14 : 4 zuerst rechnen müssen', 'x = 2 stimmt nach Probe', 'Er hätte 6 · 4 rechnen müssen'],
        hint: 'Die Umkehroperation zu „− 6“ ist „+ 6“!',
        explain: '4x − 6 = 14 | +6 → 4x = 20 | :4 → x = 5. Probe: 4 · 5 − 6 = 14.',
        tag: 'Fehlersuche',
        archetype: 'gl-error-sign',
        difficulty: d,
        rng,
        forceChoice: true,
      }),
  },
];

// 5. Formeln umstellen
const formelnFactories: ArchetypeFactory[] = [
  {
    archetype: 'fu-rect-area',
    build: (rng, d) =>
      buildRichQuestion({
        expression: 'A = a · b   →   nach b auflösen',
        prompt: 'Stelle die Rechteckformel nach b um.',
        correctLabel: 'b = A / a',
        wrongLabels: ['b = A · a', 'b = A − a', 'b = a / A'],
        hint: 'Teile beide Seiten durch a.',
        explain: 'A = a · b  | : a  →  b = A / a.',
        tag: 'Umkehraufgabe',
        archetype: 'fu-rect-area',
        difficulty: d,
        rng,
        forceChoice: true,
      }),
  },
  {
    archetype: 'fu-triangle',
    build: (rng, d) =>
      buildRichQuestion({
        expression: 'A = (g · h) / 2   →   nach h auflösen',
        prompt: 'Stelle die Dreiecksformel nach der Höhe h um.',
        correctLabel: 'h = (2 · A) / g',
        wrongLabels: ['h = A / (2 · g)', 'h = 2 · A · g', 'h = (A − g) · 2'],
        hint: 'Erst mit 2 multiplizieren, dann durch g teilen.',
        explain: '2A = g · h  | : g  →  h = (2 · A) / g.',
        steps: [
          {label: '| · 2', math: '2 · A = g · h'},
          {label: '| : g', math: 'h = (2 · A) / g'},
        ],
        tag: 'Umkehraufgabe',
        archetype: 'fu-triangle',
        difficulty: d,
        rng,
        forceChoice: true,
      }),
  },
  {
    archetype: 'fu-speed',
    build: (rng, d) => {
      const askT = rng.chance(0.5);
      return buildRichQuestion({
        expression: `v = s / t   →   nach ${askT ? 't' : 's'} auflösen`,
        story: 'Aus der Physik: Geschwindigkeit v = Weg s durch Zeit t.',
        prompt: `Welche Formel berechnet ${askT ? 'die Zeit t' : 'den Weg s'}?`,
        correctLabel: askT ? 't = s / v' : 's = v · t',
        wrongLabels: askT ? ['t = v · s', 't = v / s', 't = s − v'] : ['s = v / t', 's = t / v', 's = v + t'],
        hint: 'Multipliziere zuerst beide Seiten mit t (Nenner auflösen!).',
        explain: askT ? 'v · t = s  | : v  →  t = s / v.' : 'v = s / t  | · t  →  s = v · t.',
        tag: 'Alltag',
        archetype: 'fu-speed',
        difficulty: d,
        rng,
        forceChoice: true,
      });
    },
  },
  {
    archetype: 'fu-perimeter',
    build: (rng, d) =>
      buildRichQuestion({
        expression: 'u = 2a + 2b   →   nach a auflösen',
        prompt: 'Welche Umstellung nach a ist richtig?',
        correctLabel: 'a = (u − 2b) / 2',
        wrongLabels: ['a = u / 2 − 2b', 'a = (u + 2b) / 2', 'a = u − 2b'],
        hint: 'Erst −2b auf beiden Seiten, dann die GESAMTE Seite durch 2 teilen.',
        explain: 'u − 2b = 2a  | : 2  →  a = (u − 2b) / 2 (bzw. u/2 − b).',
        tag: 'Rechnen',
        archetype: 'fu-perimeter',
        difficulty: d,
        rng,
        forceChoice: true,
      }),
  },
  {
    archetype: 'fu-pyth',
    build: (rng, d) =>
      buildRichQuestion({
        expression: 'a² + b² = c²   →   nach a auflösen (a > 0)',
        prompt: 'Stelle den Satz des Pythagoras nach der Kathete a um.',
        correctLabel: 'a = √(c² − b²)',
        wrongLabels: ['a = √(c² + b²)', 'a = c − b', 'a = √(b² − c²)'],
        hint: 'Erst b² subtrahieren, dann die Wurzel ziehen.',
        explain: 'a² = c² − b²  →  a = √(c² − b²).',
        tag: 'Konzept',
        archetype: 'fu-pyth',
        difficulty: d,
        rng,
        forceChoice: true,
      }),
  },
  {
    archetype: 'fu-value-apply',
    build: (rng, d) => {
      const g = rng.int(4, 12);
      const h = rng.int(3, 10);
      const area = (g * h) / 2;
      return buildRichQuestion({
        expression: `A = (g · h)/2   mit A = ${fmtDe(area, 1)} cm², g = ${g} cm`,
        prompt: 'Stelle nach h um und berechne h.',
        correctLabel: fmtUnit(h, 'cm', 0),
        wrongLabels: numericDistractors(h, [area / g, area / (2 * g), h * 2], 'cm', 1),
        hint: 'Nutze h = (2 · A) / g.',
        explain: `h = (2 · ${fmtDe(area, 1)}) / ${g} = ${2 * area} / ${g} = ${h} cm.`,
        tag: 'Umkehraufgabe',
        archetype: 'fu-value-apply',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: h, unit: 'cm', placeholder: 'Höhe in cm'},
      });
    },
  },
];

// 6. Binomische Formeln
const binomischeFactories: ArchetypeFactory[] = [
  {
    archetype: 'bf-first',
    build: (rng, d) => {
      const b = scaleInt(d, rng, [2, 3, 5], [5, 8, 12]);
      const ok = `x² + ${2 * b}x + ${b * b}`;
      return buildRichQuestion({
        expression: `(x + ${b})²`,
        prompt: 'Wende die 1. binomische Formel an.',
        correctLabel: ok,
        wrongLabels: [`x² + ${b * b}`, `x² + ${b}x + ${b * b}`, `x² + ${2 * b}x + ${2 * b}`, `2x² + ${2 * b}x + ${b * b}`, `x² + ${2 * b + 2}x + ${b * b}`],
        hint: '(a + b)² = a² + 2ab + b² — vergiss das mittlere Glied 2ab nicht!',
        explain: `x² + 2 · x · ${b} + ${b}² = ${ok}.`,
        tag: 'Rechnen',
        archetype: 'bf-first',
        difficulty: d,
        rng,
        answerSpec: {
          kind: 'text',
          accepted: [`x²+${2 * b}x+${b * b}`, `x^2+${2 * b}x+${b * b}`],
          placeholder: 'z. B. x² + 6x + 9',
          quickKeys: ['x', '²', '+'],
        },
      });
    },
  },
  {
    archetype: 'bf-second',
    build: (rng, d) => {
      const b = scaleInt(d, rng, [2, 3, 5], [5, 8, 11]);
      const ok = `x² − ${2 * b}x + ${b * b}`;
      return buildRichQuestion({
        expression: `(x − ${b})²`,
        prompt: 'Wende die 2. binomische Formel an.',
        correctLabel: ok,
        wrongLabels: [`x² − ${b * b}`, `x² − ${2 * b}x − ${b * b}`, `x² − ${b}x + ${b * b}`],
        hint: '(a − b)² = a² − 2ab + b² — hinten steht ein PLUS!',
        explain: `x² − 2 · x · ${b} + (−${b})² = ${ok}.`,
        tag: 'Rechnen',
        archetype: 'bf-second',
        difficulty: d,
        rng,
        answerSpec: {
          kind: 'text',
          accepted: [`x²-${2 * b}x+${b * b}`, `x^2-${2 * b}x+${b * b}`],
          placeholder: 'z. B. x² − 8x + 16',
          quickKeys: ['x', '²', '−', '+'],
        },
      });
    },
  },
  {
    archetype: 'bf-third',
    build: (rng, d) => {
      const b = scaleInt(d, rng, [2, 4, 6], [6, 9, 13]);
      const ok = `x² − ${b * b}`;
      return buildRichQuestion({
        expression: `(x + ${b})(x − ${b})`,
        prompt: 'Wende die 3. binomische Formel an.',
        correctLabel: ok,
        wrongLabels: [`x² + ${b * b}`, `x² − ${2 * b}x − ${b * b}`, `x² − ${2 * b}`, `x² − ${b * b + 2}`, `2x − ${b * b}`],
        hint: '(a + b)(a − b) = a² − b² — die Mischglieder heben sich auf!',
        explain: `x² − ${b}x + ${b}x − ${b * b} = ${ok}.`,
        tag: 'Rechnen',
        archetype: 'bf-third',
        difficulty: d,
        rng,
        answerSpec: {
          kind: 'text',
          accepted: [`x²-${b * b}`, `x^2-${b * b}`],
          placeholder: 'z. B. x² − 25',
          quickKeys: ['x', '²', '−'],
        },
      });
    },
  },
  {
    archetype: 'bf-factor-back',
    build: (rng, d) => {
      const b = rng.int(3, 9);
      const isSecond = rng.chance(0.5);
      const expr = `x² ${isSecond ? '−' : '+'} ${2 * b}x + ${b * b}`;
      const ok = `(x ${isSecond ? '−' : '+'} ${b})²`;
      return buildRichQuestion({
        expression: expr,
        prompt: 'Faktorisiere rückwärts mit einer binomischen Formel.',
        correctLabel: ok,
        wrongLabels: [
          `(x ${isSecond ? '+' : '−'} ${b})²`,
          `(x + ${b})(x − ${b})`,
          `(x ${isSecond ? '−' : '+'} ${b * b})²`,
        ],
        hint: `Ziehe die Wurzel aus ${b * b} (= ${b}) und prüfe das Vorzeichen vor ${2 * b}x.`,
        explain: `${ok} = x² ${isSecond ? '−' : '+'} ${2 * b}x + ${b * b}.`,
        tag: 'Umkehraufgabe',
        archetype: 'bf-factor-back',
        difficulty: d,
        rng,
        forceChoice: true,
      });
    },
  },
  {
    archetype: 'bf-mental-math',
    build: (rng, d) => {
      const [base, delta] = rng.pick(d === 'leicht' ? [[20, 1], [30, 1], [20, 2]] : [[30, 2], [40, 1], [50, 2], [100, 1]]);
      const ans = base * base - delta * delta;
      return buildRichQuestion({
        expression: `${base + delta} · ${base - delta}`,
        story: 'Kopfrechentrick mit der 3. binomischen Formel!',
        prompt: 'Berechne das Produkt geschickt:',
        correctLabel: `${ans}`,
        wrongLabels: numericDistractors(ans, [base * base + delta * delta, base * base - 2 * delta, base * base], '', 0),
        hint: `Schreibe als (${base} + ${delta})(${base} − ${delta}) = ${base}² − ${delta}².`,
        explain: `${base}² − ${delta}² = ${base * base} − ${delta * delta} = ${ans}.`,
        tag: 'Alltag',
        archetype: 'bf-mental-math',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: ans, placeholder: 'Produkt'},
      });
    },
  },
  {
    archetype: 'bf-error-mid',
    build: (rng, d) => {
      const b = rng.int(3, 7);
      return buildRichQuestion({
        expression: `Lara schreibt: (x + ${b})² = x² + ${b * b}`,
        prompt: 'Was hat Lara vergessen?',
        correctLabel: `Das doppelte Mischglied + ${2 * b}x`,
        wrongLabels: [`Ein Minus vor ${b * b}`, `Das einfache Mischglied + ${b}x`, 'Nichts, die Formel stimmt'],
        hint: `Teste mit x = 1: (1 + ${b})² = ${(1 + b) ** 2}, aber 1² + ${b * b} = ${1 + b * b}!`,
        explain: `(x + ${b})² = x² + ${2 * b}x + ${b * b}.`,
        tag: 'Fehlersuche',
        archetype: 'bf-error-mid',
        difficulty: d,
        rng,
        forceChoice: true,
      });
    },
  },
];

// 7. Quadratische Gleichung
const quadratischFactories: ArchetypeFactory[] = [
  {
    archetype: 'qg-pure',
    build: (rng, d) => {
      const r = scaleInt(d, rng, [2, 4, 6], [7, 11, 15]);
      const ok = `x₁ = ${r}; x₂ = −${r}`;
      return buildRichQuestion({
        expression: `x² = ${r * r}`,
        prompt: 'Bestimme ALLE Lösungen der Gleichung.',
        correctLabel: ok,
        wrongLabels: [`nur x = ${r}`, `x = ${r * r / 2}`, `keine Lösung`],
        hint: `Auch (−${r}) · (−${r}) ergibt +${r * r}!`,
        explain: `Wurzelziehen liefert zwei Lösungen: +${r} und −${r}.`,
        tag: 'Konzept',
        archetype: 'qg-pure',
        difficulty: d,
        rng,
        forceChoice: true,
      });
    },
  },
  {
    archetype: 'qg-factor-x',
    build: (rng, d) => {
      const b = scaleInt(d, rng, [2, 4, 6], [6, 10, 14]);
      const sub = rng.chance(0.55);
      const r2 = sub ? b : -b;
      const ok = `x₁ = 0; x₂ = ${r2}`;
      return buildRichQuestion({
        expression: `x² ${sub ? '−' : '+'} ${b}x = 0`,
        prompt: 'Löse durch Ausklammern von x.',
        correctLabel: ok,
        wrongLabels: [`nur x = ${r2}`, `x₁ = 0; x₂ = ${-r2}`, `x₁ = 1; x₂ = ${r2}`],
        hint: `Schreibe x · (x ${sub ? '−' : '+'} ${b}) = 0 (Satz vom Nullprodukt).`,
        explain: `Entweder x = 0 oder x ${sub ? '−' : '+'} ${b} = 0 → x₂ = ${r2}.`,
        tag: 'Rechnen',
        archetype: 'qg-factor-x',
        difficulty: d,
        rng,
        forceChoice: true,
      });
    },
  },
  {
    archetype: 'qg-pq-roots',
    build: (rng, d) => {
      const r1 = rng.int(1, d === 'leicht' ? 4 : 6);
      const r2 = rng.int(r1 + 1, d === 'leicht' ? 6 : 9);
      const p = -(r1 + r2);
      const q = r1 * r2;
      const ok = `x₁ = ${r1}; x₂ = ${r2}`;
      return buildRichQuestion({
        expression: `x² − ${Math.abs(p)}x + ${q} = 0`,
        prompt: 'Bestimme die beiden Lösungen (pq-Formel oder Vieta).',
        correctLabel: ok,
        wrongLabels: [
          `x₁ = −${r1}; x₂ = −${r2}`,
          `x₁ = ${r1}; x₂ = −${r2}`,
          `x₁ = ${Math.abs(p)}; x₂ = ${q}`,
        ],
        hint: `Vieta-Tipp: Suche zwei Zahlen mit Summe ${r1 + r2} und Produkt ${q}.`,
        explain: `(x − ${r1})(x − ${r2}) = 0  →  x₁ = ${r1} und x₂ = ${r2}.`,
        steps: [
          {label: 'p und q ablesen', math: `p = ${p},  q = ${q}`},
          {label: 'Faktorisieren', math: `(x − ${r1})(x − ${r2}) = 0`},
          {label: 'Lösungen', math: ok},
        ],
        tag: 'Rechnen',
        archetype: 'qg-pq-roots',
        difficulty: d,
        rng,
        forceChoice: true,
      });
    },
  },
  {
    archetype: 'qg-positive-root',
    build: (rng, d) => {
      const r = scaleInt(d, rng, [3, 5, 7], [7, 10, 14]);
      const add = rng.int(4, 20);
      const rhs = r * r + add;
      return buildRichQuestion({
        expression: `x² + ${add} = ${rhs}`,
        prompt: 'Gib die POSITIVE Lösung (x > 0) an.',
        correctLabel: `${r}`,
        wrongLabels: numericDistractors(r, [rhs - add, Math.round((rhs - add) / 2), r + 2], '', 0),
        hint: `Subtrahiere zuerst ${add} und ziehe dann die Wurzel.`,
        explain: `x² = ${r * r}  →  positive Lösung x = ${r}.`,
        tag: 'Rechnen',
        archetype: 'qg-positive-root',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: r, prefix: 'x =', placeholder: 'positive Lösung'},
      });
    },
  },
  {
    archetype: 'qg-discriminant',
    build: (rng, d) => {
      const variant = rng.pick(['none', 'one', 'two'] as const);
      const expr =
        variant === 'none'
          ? 'x² + 9 = 0'
          : variant === 'one'
            ? '(x − 4)² = 0'
            : 'x² − 16 = 0';
      const ok =
        variant === 'none'
          ? 'Keine reelle Lösung'
          : variant === 'one'
            ? 'Genau 1 Lösung (x = 4)'
            : 'Genau 2 Lösungen (x = ±4)';
      return buildRichQuestion({
        expression: expr,
        prompt: 'Wie viele reelle Lösungen hat diese Gleichung?',
        correctLabel: ok,
        wrongLabels: [
          variant === 'none' ? 'Genau 2 Lösungen (x = ±3)' : 'Keine reelle Lösung',
          variant === 'one' ? 'Genau 2 Lösungen (x = ±4)' : 'Genau 1 Lösung',
          'Unendlich viele Lösungen',
        ],
        hint: 'Ein Quadrat x² kann im Reellen niemals negativ sein!',
        explain:
          variant === 'none'
            ? 'x² = −9 hat im Reellen keine Lösung.'
            : variant === 'one'
              ? 'Nur für x = 4 ist (x − 4)² = 0.'
              : 'x² = 16 liefert x₁ = 4 und x₂ = −4.',
        tag: 'Vergleich',
        archetype: 'qg-discriminant',
        difficulty: d,
        rng,
        forceChoice: true,
      });
    },
  },
  {
    archetype: 'qg-alltag-area',
    build: (rng, d) => {
      const a = scaleInt(d, rng, [4, 6, 9], [8, 12, 16]);
      const area = a * a;
      return buildRichQuestion({
        expression: `a² = ${area} m²`,
        story: `Ein quadratischer Garten hat einen Flächeninhalt von ${area} m².`,
        prompt: 'Wie lang ist eine Seite a des Gartens?',
        correctLabel: fmtUnit(a, 'm', 0),
        wrongLabels: numericDistractors(a, [area / 4, area / 2, a + 2], 'm', 0),
        hint: 'Eine Seitenlänge muss positiv sein: a = √A.',
        explain: `√${area} = ${a} m (die negative Lösung −${a} ist für Längen nicht sinnvoll).`,
        visual: {kind: 'rectangle', widthLabel: 'a = ?', heightLabel: 'a = ?'},
        tag: 'Alltag',
        archetype: 'qg-alltag-area',
        difficulty: d,
        rng,
        answerSpec: {kind: 'number', value: a, unit: 'm', placeholder: 'Länge in m'},
      });
    },
  },
];

export function generateGleichungRound(
  item: string,
  difficulty: TaskDifficulty,
  rng: SeededRng,
  count: number,
): MathQuestion[] {
  let factories: ArchetypeFactory[];
  switch (item) {
    case 'Terme aufstellen':
      factories = termeAufstellenFactories;
      break;
    case 'Terme berechnen':
      factories = termeBerechnenFactories;
      break;
    case 'Terme vereinfachen':
      factories = termeVereinfachenFactories;
      break;
    case 'Gleichung mit einer Unbekannten':
      factories = gleichungEineFactories;
      break;
    case 'Formeln umstellen':
      factories = formelnFactories;
      break;
    case 'Binomische Formeln':
      factories = binomischeFactories;
      break;
    case 'Quadratische Gleichung':
      factories = quadratischFactories;
      break;
    default:
      factories = gleichungEineFactories;
      break;
  }
  return assembleDiverseRound(factories, count, rng, difficulty);
}
