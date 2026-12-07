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

const TRIPLES: ReadonlyArray<readonly [number, number, number]> = [
  [3, 4, 5],
  [6, 8, 10],
  [5, 12, 13],
  [9, 12, 15],
  [8, 15, 17],
  [7, 24, 25],
];

function rDiff(d: TaskDifficulty, rng: SeededRng, e: [number, number], m: [number, number], h: [number, number]): number {
  const [lo, hi] = d === 'leicht' ? e : d === 'mittel' ? m : h;
  return rng.int(lo, hi);
}

function piLbl(c: number, unit: string): string {
  return unit ? `${fmtDe(c, 2)}π ${unit}` : `${fmtDe(c, 2)}π`;
}

function piWrong(c: number, list: readonly number[], unit: string): string[] {
  const seen = new Set([piLbl(c, unit)]);
  const out: string[] = [];
  for (const w of list) {
    if (w <= 0 || !Number.isFinite(w)) continue;
    const s = piLbl(w, unit);
    if (!seen.has(s)) {
      seen.add(s);
      out.push(s);
    }
    if (out.length === 3) return out;
  }
  for (const off of [2, -2, 4, 6, 8]) {
    if (c + off <= 0) continue;
    const s = piLbl(c + off, unit);
    if (!seen.has(s)) {
      seen.add(s);
      out.push(s);
    }
    if (out.length === 3) break;
  }
  return out;
}

// Rechteck & Umfang/Inhalt
function rechteckFactories(): ArchetypeFactory[] {
  return [
    {
      archetype: 'rect-area',
      build: (rng, d) => {
        const a = rDiff(d, rng, [3, 8], [5, 13], [8, 19]);
        const b = rDiff(d, rng, [2, 6], [4, 10], [6, 15]);
        const area = a * b;
        return buildRichQuestion({
          expression: `Rechteck · a = ${a} cm · b = ${b} cm`,
          prompt: 'Berechne den Flächeninhalt A.',
          correctLabel: fmtUnit(area, 'cm²'),
          wrongLabels: numericDistractors(area, [2 * (a + b), a + b, area / 2, a * a], 'cm²'),
          hint: 'A = a · b.',
          explain: `A = ${a} · ${b} = ${area} cm².`,
          steps: [{label: 'Formel', math: `A = ${a} · ${b} = ${area} cm²`}],
          visual: {kind: 'rectangle', widthLabel: `${a} cm`, heightLabel: `${b} cm`},
          tag: 'Rechnen',
          archetype: 'rect-area',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: area, unit: 'cm²'},
        });
      },
    },
    {
      archetype: 'rect-perim',
      build: (rng, d) => {
        const a = rDiff(d, rng, [4, 9], [6, 15], [9, 22]);
        const b = rDiff(d, rng, [2, 6], [4, 11], [6, 16]);
        const u = 2 * (a + b);
        return buildRichQuestion({
          expression: `Rechteck · a = ${a} cm · b = ${b} cm`,
          prompt: 'Berechne den Umfang u (einmal rundherum).',
          correctLabel: fmtUnit(u, 'cm'),
          wrongLabels: numericDistractors(u, [a + b, a * b, 2 * a + b, a + 2 * b], 'cm'),
          hint: 'u = 2 · (a + b).',
          explain: `u = 2 · (${a} + ${b}) = ${u} cm.`,
          visual: {kind: 'rectangle', widthLabel: `${a} cm`, heightLabel: `${b} cm`},
          tag: 'Grafik',
          archetype: 'rect-perim',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: u, unit: 'cm'},
        });
      },
    },
    {
      archetype: 'rect-rev-b',
      build: (rng, d) => {
        const a = rDiff(d, rng, [3, 7], [5, 12], [7, 16]);
        const b = rDiff(d, rng, [2, 6], [4, 10], [6, 14]);
        const area = a * b;
        return buildRichQuestion({
          expression: `A = ${area} cm² · a = ${a} cm`,
          prompt: 'Wie breit ist das Rechteck (b = ?)?',
          correctLabel: fmtUnit(b, 'cm'),
          wrongLabels: numericDistractors(b, [area - a, Math.round(area / 2) - a, b * 2], 'cm'),
          hint: 'Teile die Fläche A durch die bekannte Seite a.',
          explain: `b = ${area} : ${a} = ${b} cm.`,
          visual: {kind: 'rectangle', widthLabel: `${a} cm`, heightLabel: 'b = ?'},
          tag: 'Umkehraufgabe',
          archetype: 'rect-rev-b',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: b, unit: 'cm'},
          preferInput: true,
        });
      },
    },
    {
      archetype: 'rect-rev-u',
      build: (rng, d) => {
        const a = rDiff(d, rng, [4, 8], [6, 13], [8, 18]);
        const b = rDiff(d, rng, [2, 6], [4, 9], [5, 13]);
        const u = 2 * (a + b);
        return buildRichQuestion({
          expression: `u = ${u} cm · a = ${a} cm`,
          prompt: 'Der Umfang beträgt ' + u + ' cm. Wie lang ist Seite b?',
          correctLabel: fmtUnit(b, 'cm'),
          wrongLabels: numericDistractors(b, [u - a, u - 2 * a, Math.round(u / 2)], 'cm'),
          hint: 'Halbiere zuerst den Umfang (u : 2 = a + b) und ziehe dann a ab.',
          explain: `u : 2 = ${a + b} cm → b = ${a + b} − ${a} = ${b} cm.`,
          steps: [
            {label: 'Halber Umfang', math: `${u} : 2 = ${a + b} cm`},
            {label: 'Seite b', math: `${a + b} − ${a} = ${b} cm`},
          ],
          visual: {kind: 'rectangle', widthLabel: `${a} cm`, heightLabel: 'b = ?'},
          tag: 'Umkehraufgabe',
          archetype: 'rect-rev-u',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: b, unit: 'cm'},
        });
      },
    },
    {
      archetype: 'rect-garden',
      build: (rng, d) => {
        const a = rDiff(d, rng, [6, 10], [8, 14], [12, 20]);
        const b = rDiff(d, rng, [4, 7], [5, 9], [7, 12]);
        const gate = d === 'leicht' ? 0 : 2;
        const fence = 2 * (a + b) - gate;
        return buildRichQuestion({
          expression: `Garten · ${a} m × ${b} m${gate ? ` · Tor ${gate} m` : ''}`,
          story: `Ein rechteckiger Garten (${a} m × ${b} m) wird eingezäunt.${gate ? ` Für das Gartentor bleiben ${gate} m frei.` : ''}`,
          prompt: 'Wie viel Meter Zaun müssen gekauft werden?',
          correctLabel: fmtUnit(fence, 'm'),
          wrongLabels: numericDistractors(fence, [a * b, 2 * (a + b) + gate, a + b - gate], 'm'),
          hint: 'Zaun = Umfang u = 2 · (a + b)' + (gate ? `, minus ${gate} m Tor.` : '.'),
          explain: `2 · (${a} + ${b})${gate ? ` − ${gate}` : ''} = ${fence} m.`,
          visual: {kind: 'rectangle', widthLabel: `${a} m`, heightLabel: `${b} m`},
          tag: 'Alltag',
          archetype: 'rect-garden',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: fence, unit: 'm'},
        });
      },
    },
    {
      archetype: 'rect-units',
      build: (rng, d) => {
        const dm = rng.int(2, 6);
        const cm2 = dm * 100;
        return buildRichQuestion({
          expression: `${dm} dm² = ? cm²`,
          prompt: `Rechne die Fläche ${dm} dm² in cm² um.`,
          correctLabel: `${cm2} cm²`,
          wrongLabels: [`${dm * 10} cm²`, `${dm * 1000} cm²`, `${dm * 20} cm²`],
          hint: 'Bei Flächen ist die Umrechnungszahl 100 (10 · 10).',
          explain: `${dm} · 100 = ${cm2} cm².`,
          tag: 'Einheiten',
          archetype: 'rect-units',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: cm2, unit: 'cm²'},
        });
      },
    },
    {
      archetype: 'rect-error',
      build: (rng, d) => buildRichQuestion({
        expression: 'Elias: u = 8 · 5 = 40 cm (statt Umfang)',
        story: 'Elias will den Umfang eines Rechtecks (8 cm × 5 cm) berechnen und rechnet 8 · 5 = 40 cm.',
        prompt: 'Welchen Fehler hat er gemacht?',
        correctLabel: 'Er hat den Flächeninhalt statt den Umfang (26 cm) berechnet',
        wrongLabels: ['Er hätte 8 + 5 = 13 cm rechnen müssen', 'Er hätte durch 2 teilen müssen', 'Die Rechnung stimmt'],
        hint: 'Umfang = Summe aller 4 Seitenlängen!',
        explain: 'u = 2 · (8 + 5) = 26 cm; A = 8 · 5 = 40 cm².',
        visual: {kind: 'rectangle', widthLabel: '8 cm', heightLabel: '5 cm'},
        tag: 'Fehlersuche',
        archetype: 'rect-error',
        difficulty: d,
        rng,
        forceChoice: true,
      }),
    },
    {
      archetype: 'rect-compare',
      build: (rng, d) => {
        const s = rng.pick([4, 6, 8]);
        const areaSq = s * s;
        const a = s + 2, b = s - 2;
        const areaR = a * b;
        return buildRichQuestion({
          expression: `Quadrat ${s}×${s} cm   vs.   Rechteck ${a}×${b} cm`,
          prompt: `Beide haben denselben Umfang (${4 * s} cm). Welche Figur hat die größere Fläche?`,
          correctLabel: `Quadrat (${areaSq} cm² > ${areaR} cm²)`,
          wrongLabels: [`Rechteck (${areaR} cm²)`, `Beide sind gleich groß (${areaSq} cm²)`, 'Kann man nicht bestimmen'],
          hint: 'Bei gleichem Umfang hat das Quadrat immer die größte Fläche!',
          explain: `Quadrat: ${s}·${s} = ${areaSq} cm². Rechteck: ${a}·${b} = ${areaR} cm².`,
          tag: 'Vergleich',
          archetype: 'rect-compare',
          difficulty: d,
          rng,
          forceChoice: true,
        });
      },
    },
  ];
}

// Dreieck
function dreieckFactories(): ArchetypeFactory[] {
  return [
    {
      archetype: 'tri-area',
      build: (rng, d) => {
        const g = rDiff(d, rng, [4, 10], [6, 14], [9, 20]);
        const h = rng.pick(d === 'leicht' ? [2, 4, 6] : [4, 6, 8, 10, 12]);
        const a = (g * h) / 2;
        return buildRichQuestion({
          expression: `Dreieck · g = ${g} cm · h = ${h} cm`,
          prompt: 'Berechne den Flächeninhalt A des Dreiecks.',
          correctLabel: fmtUnit(a, 'cm²'),
          wrongLabels: numericDistractors(a, [g * h, g + h, 2 * (g + h)], 'cm²'),
          hint: 'A = (g · h) : 2.',
          explain: `(${g} · ${h}) : 2 = ${a} cm².`,
          visual: {kind: 'triangle', baseLabel: `${g} cm`, heightLabel: `${h} cm`},
          tag: 'Rechnen',
          archetype: 'tri-area',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: a, unit: 'cm²'},
        });
      },
    },
    {
      archetype: 'tri-rev-h',
      build: (rng, d) => {
        const g = rDiff(d, rng, [4, 8], [6, 12], [8, 16]);
        const h = rDiff(d, rng, [3, 6], [4, 10], [6, 14]);
        const a = (g * h) / 2;
        return buildRichQuestion({
          expression: `A = ${fmtDe(a)} cm² · g = ${g} cm`,
          prompt: 'Wie hoch ist das Dreieck (h = ?)?',
          correctLabel: fmtUnit(h, 'cm'),
          wrongLabels: numericDistractors(h, [a / g, h * 2, a - g], 'cm'),
          hint: 'Verdopple zuerst A und teile dann durch g: h = (2 · A) : g.',
          explain: `(2 · ${fmtDe(a)}) : ${g} = ${h} cm.`,
          visual: {kind: 'triangle', baseLabel: `${g} cm`, heightLabel: 'h = ?'},
          tag: 'Umkehraufgabe',
          archetype: 'tri-rev-h',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: h, unit: 'cm'},
          preferInput: true,
        });
      },
    },
    {
      archetype: 'tri-angles',
      build: (rng, d) => {
        const a = rng.int(25, 75), b = rng.int(30, 80);
        const c = 180 - a - b;
        return buildRichQuestion({
          expression: `α = ${a}° · β = ${b}° · γ = ?`,
          prompt: 'Berechne den fehlenden dritten Innenwinkel γ im Dreieck.',
          correctLabel: `${c}°`,
          wrongLabels: numericDistractors(c, [90 - a, a + b, 360 - a - b, c + 10], '°'),
          hint: 'Die Winkelsumme im Dreieck ist immer 180°.',
          explain: `180° − ${a}° − ${b}° = ${c}°.`,
          tag: 'Rechnen',
          archetype: 'tri-angles',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: c, unit: '°'},
        });
      },
    },
    {
      archetype: 'tri-sail',
      build: (rng, d) => {
        const g = rng.pick([4, 6, 8]), h = rng.pick([5, 7, 9, 10]);
        const a = (g * h) / 2;
        return buildRichQuestion({
          expression: `Segel · Basis ${g} m · Höhe ${h} m`,
          story: `Ein dreieckiges Boot-Segel ist unten ${g} m breit und ${h} m hoch.`,
          prompt: 'Wie viel m² Segeltuch werden benötigt?',
          correctLabel: fmtUnit(a, 'm²'),
          wrongLabels: numericDistractors(a, [g * h, g + h, a * 2], 'm²'),
          hint: 'Dreiecksfläche A = (g · h) : 2.',
          explain: `(${g} · ${h}) : 2 = ${a} m².`,
          visual: {kind: 'triangle', baseLabel: `${g} m`, heightLabel: `${h} m`},
          tag: 'Alltag',
          archetype: 'tri-sail',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: a, unit: 'm²'},
        });
      },
    },
    {
      archetype: 'tri-perim',
      build: (rng, d) => {
        const a = rDiff(d, rng, [4, 8], [6, 12], [8, 16]);
        const b = rDiff(d, rng, [4, 7], [5, 11], [7, 15]);
        const c = rng.int(Math.abs(a - b) + 2, a + b - 2);
        const u = a + b + c;
        return buildRichQuestion({
          expression: `a = ${a} cm · b = ${b} cm · c = ${c} cm`,
          prompt: 'Berechne den Umfang u des Dreiecks.',
          correctLabel: fmtUnit(u, 'cm'),
          wrongLabels: numericDistractors(u, [a + b, (a * b) / 2, u + 4], 'cm'),
          hint: 'Addiere alle drei Seiten: u = a + b + c.',
          explain: `${a} + ${b} + ${c} = ${u} cm.`,
          tag: 'Rechnen',
          archetype: 'tri-perim',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: u, unit: 'cm'},
        });
      },
    },
    {
      archetype: 'tri-type',
      build: (rng, d) => {
        const item = rng.pick([
          {e: 'Seiten: 6 cm, 6 cm, 6 cm', r: 'Gleichseitiges Dreieck', w: ['Rechtwinkliges Dreieck', 'Stumpfwinkliges Dreieck', 'Ungleichseitiges Dreieck']},
          {e: 'Winkel: 90°, 40°, 50°', r: 'Rechtwinkliges Dreieck', w: ['Gleichseitiges Dreieck', 'Stumpfwinkliges Dreieck', 'Gleichschenkliges Dreieck']},
          {e: 'Winkel: 115°, 35°, 30°', r: 'Stumpfwinkliges Dreieck', w: ['Spitzwinkliges Dreieck', 'Rechtwinkliges Dreieck', 'Gleichseitiges Dreieck']},
          {e: 'Seiten: 7 cm, 7 cm, 4 cm', r: 'Gleichschenkliges Dreieck', w: ['Gleichseitiges Dreieck', 'Ungleichseitiges Dreieck', 'Rechtwinkliges Dreieck']},
        ]);
        return buildRichQuestion({
          expression: item.e,
          prompt: 'Welche Dreiecksart liegt vor?',
          correctLabel: item.r,
          wrongLabels: item.w,
          hint: 'Prüfe gleiche Seiten oder den größten Winkel.',
          explain: `${item.e} → ${item.r}.`,
          tag: 'Konzept',
          archetype: 'tri-type',
          difficulty: d,
          rng,
          forceChoice: true,
        });
      },
    },
    {
      archetype: 'tri-error',
      build: (rng, d) => buildRichQuestion({
        expression: 'Lukas: A = 10 · 6 = 60 cm²',
        story: 'Lukas berechnet die Fläche eines Dreiecks mit g = 10 cm und h = 6 cm.',
        prompt: 'Was fehlt bei seiner Rechnung?',
        correctLabel: 'Durch 2 teilen vergessen (richtig: 30 cm²)',
        wrongLabels: ['Durch 3 teilen vergessen (20 cm²)', 'Er muss mal 2 rechnen (120 cm²)', 'Alles ist richtig'],
        hint: 'Ein Dreieck ist genau ein halbes Parallelogramm.',
        explain: 'A = (10 · 6) : 2 = 30 cm².',
        visual: {kind: 'triangle', baseLabel: '10 cm', heightLabel: '6 cm'},
        tag: 'Fehlersuche',
        archetype: 'tri-error',
        difficulty: d,
        rng,
        forceChoice: true,
      }),
    },
  ];
}

// Pythagoras
function pythagorasFactories(): ArchetypeFactory[] {
  return [
    {
      archetype: 'pyth-hyp',
      build: (rng, d) => {
        const [a, b, c] = rng.pick(d === 'leicht' ? TRIPLES.slice(0, 2) : TRIPLES);
        return buildRichQuestion({
          expression: `a = ${a} cm · b = ${b} cm → c = ?`,
          prompt: 'Berechne die Hypotenuse c im rechtwinkligen Dreieck.',
          correctLabel: fmtUnit(c, 'cm'),
          wrongLabels: numericDistractors(c, [a + b, a * a + b * b, Math.abs(b - a)], 'cm'),
          hint: 'c = √(a² + b²).',
          explain: `√(${a * a} + ${b * b}) = √${c * c} = ${c} cm.`,
          steps: [
            {label: 'Quadrate', math: `${a}² + ${b}² = ${a * a} + ${b * b} = ${c * c}`},
            {label: 'Wurzel', math: `c = √${c * c} = ${c} cm`},
          ],
          visual: {kind: 'rightTriangle', aLabel: `${a} cm`, bLabel: `${b} cm`, cLabel: 'c = ?', highlight: 'c'},
          tag: 'Rechnen',
          archetype: 'pyth-hyp',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: c, unit: 'cm'},
        });
      },
    },
    {
      archetype: 'pyth-kat',
      build: (rng, d) => {
        const [a, b, c] = rng.pick(d === 'leicht' ? TRIPLES.slice(0, 3) : TRIPLES);
        return buildRichQuestion({
          expression: `c = ${c} cm · a = ${a} cm → b = ?`,
          prompt: 'Berechne die fehlende Kathete b!',
          correctLabel: fmtUnit(b, 'cm'),
          wrongLabels: numericDistractors(b, [c - a, Math.round(Math.hypot(a, c)), c * c - a * a], 'cm'),
          hint: 'Gesucht ist eine Kathete → SUBTRAHIEREN: b = √(c² − a²).',
          explain: `√(${c * c} − ${a * a}) = √${b * b} = ${b} cm.`,
          steps: [{label: 'Umstellen', math: `b = √(${c}² − ${a}²) = √${b * b} = ${b} cm`}],
          visual: {kind: 'rightTriangle', aLabel: `${a} cm`, bLabel: 'b = ?', cLabel: `${c} cm`},
          tag: 'Umkehraufgabe',
          archetype: 'pyth-kat',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: b, unit: 'cm'},
          preferInput: true,
        });
      },
    },
    {
      archetype: 'pyth-ladder',
      build: (rng, d) => {
        const [dist, h, len] = rng.pick([[3, 4, 5], [6, 8, 10], [5, 12, 13]] as const);
        return buildRichQuestion({
          expression: `Leiter ${len} m · Abstand ${dist} m`,
          story: `Eine ${len} m lange Leiter lehnt an einer senkrechten Hauswand. Ihr Fuß steht ${dist} m von der Wand entfernt.`,
          prompt: 'Wie hoch reicht die Leiter an der Wand?',
          correctLabel: fmtUnit(h, 'm'),
          wrongLabels: numericDistractors(h, [len - dist, len + dist, Math.round(Math.hypot(len, dist))], 'm'),
          hint: 'Die Leiter ist die Hypotenuse c! Also h = √(c² − a²).',
          explain: `h = √(${len}² − ${dist}²) = √${h * h} = ${h} m.`,
          visual: {kind: 'rightTriangle', aLabel: `${dist} m`, bLabel: 'h = ?', cLabel: `${len} m`},
          tag: 'Alltag',
          archetype: 'pyth-ladder',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: h, unit: 'm'},
        });
      },
    },
    {
      archetype: 'pyth-diag',
      build: (rng, d) => {
        const [a, b, c] = rng.pick(TRIPLES.slice(0, 4));
        return buildRichQuestion({
          expression: `Rechteck · ${a} cm × ${b} cm`,
          story: `Ein Bildschirm-Rahmen ist ${a * 2} cm hoch und ${b * 2} cm breit.`,
          prompt: 'Wie lang ist die Diagonale d?',
          correctLabel: fmtUnit(c * 2, 'cm'),
          wrongLabels: numericDistractors(c * 2, [(a + b) * 2, c, Math.abs(b - a) * 2], 'cm'),
          hint: 'Die Diagonale teilt das Rechteck in zwei rechtwinklige Dreiecke.',
          explain: `√(${(a * 2) ** 2} + ${(b * 2) ** 2}) = ${c * 2} cm.`,
          visual: {kind: 'rectangle', widthLabel: `${b * 2} cm`, heightLabel: `${a * 2} cm`},
          tag: 'Alltag',
          archetype: 'pyth-diag',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: c * 2, unit: 'cm'},
        });
      },
    },
    {
      archetype: 'pyth-check',
      build: (rng, d) => {
        const isRight = rng.chance(0.5);
        const [a, b, c] = isRight ? rng.pick([[3, 4, 5], [5, 12, 13], [6, 8, 10]]) : rng.pick([[4, 5, 7], [5, 6, 8], [3, 5, 6]]);
        return buildRichQuestion({
          expression: `Seiten: ${a} cm, ${b} cm, ${c} cm`,
          prompt: 'Ist dieses Dreieck rechtwinklig?',
          correctLabel: isRight ? `Ja, denn ${a}² + ${b}² = ${c}² (${c * c})` : `Nein, denn ${a}² + ${b}² = ${a * a + b * b} ≠ ${c * c}`,
          wrongLabels: isRight
            ? ['Nein, es ist stumpfwinklig', 'Nein, weil a + b ≠ c', 'Kann man ohne Winkel nicht prüfen']
            : ['Ja, immer wenn c am längsten ist', `Ja, denn ${a}² + ${b}² = ${c * c}`, 'Kann man nicht prüfen'],
          hint: 'Prüfe, ob a² + b² gleich c² ist (c = längste Seite).',
          explain: `${a * a} + ${b * b} = ${a * a + b * b}, und ${c}² = ${c * c}.`,
          tag: 'Vergleich',
          archetype: 'pyth-check',
          difficulty: d,
          rng,
          forceChoice: true,
        });
      },
    },
    {
      archetype: 'pyth-error',
      build: (rng, d) => buildRichQuestion({
        expression: 'c = 13, a = 5 → Sofie: b = √(13² + 5²)',
        story: 'Sofie sucht die Kathete b und addiert c² + a².',
        prompt: 'Wo liegt der Fehler?',
        correctLabel: 'Für eine Kathete muss man subtrahieren: √(13² − 5²) = 12',
        wrongLabels: ['Sie hätte 13 + 5 = 18 rechnen müssen', 'Die Wurzel ist unnötig', 'Alles ist richtig'],
        hint: 'Die Hypotenuse c ist immer die längste Seite!',
        explain: 'b² = c² − a² = 169 − 25 = 144 → b = 12.',
        visual: {kind: 'rightTriangle', aLabel: '5', bLabel: 'b = ?', cLabel: '13'},
        tag: 'Fehlersuche',
        archetype: 'pyth-error',
        difficulty: d,
        rng,
        forceChoice: true,
      }),
    },
  ];
}

// Parallelogramm, Trapez, Raute/Drachen
function parallelogrammFactories(): ArchetypeFactory[] {
  return [
    {
      archetype: 'para-area',
      build: (rng, d) => {
        const g = rDiff(d, rng, [4, 9], [6, 14], [9, 19]);
        const h = rDiff(d, rng, [3, 6], [4, 10], [6, 14]);
        const a = g * h;
        return buildRichQuestion({
          expression: `Parallelogramm · g = ${g} cm · h = ${h} cm`,
          prompt: 'Berechne den Flächeninhalt A.',
          correctLabel: fmtUnit(a, 'cm²'),
          wrongLabels: numericDistractors(a, [a / 2, 2 * (g + h), g + h], 'cm²'),
          hint: 'A = g · h (nicht durch 2 teilen!).',
          explain: `${g} · ${h} = ${a} cm².`,
          visual: {kind: 'parallelogram', baseLabel: `${g} cm`, heightLabel: `${h} cm`},
          tag: 'Rechnen',
          archetype: 'para-area',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: a, unit: 'cm²'},
        });
      },
    },
    {
      archetype: 'para-trap-side',
      build: (rng, d) => {
        const g = rDiff(d, rng, [6, 10], [8, 13], [10, 16]);
        const h = rDiff(d, rng, [3, 6], [4, 8], [5, 10]);
        const side = h + rng.int(2, 4);
        return buildRichQuestion({
          expression: `g = ${g} cm · b = ${side} cm · h = ${h} cm`,
          prompt: 'Achtung, drei Maße! Berechne den Flächeninhalt A (nicht die schräge Seite b nutzen!).',
          correctLabel: fmtUnit(g * h, 'cm²'),
          wrongLabels: numericDistractors(g * h, [g * side, 2 * (g + side), (g * h) / 2], 'cm²'),
          hint: 'Für die Fläche zählt immer die senkrechte Höhe h, nie die schräge Seite b.',
          explain: `A = g · h = ${g} · ${h} = ${g * h} cm².`,
          visual: {kind: 'parallelogram', baseLabel: `${g} cm`, heightLabel: `${h} cm`},
          tag: 'Fehlersuche',
          archetype: 'para-trap-side',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: g * h, unit: 'cm²'},
        });
      },
    },
    {
      archetype: 'para-rev-h',
      build: (rng, d) => {
        const g = rDiff(d, rng, [4, 8], [6, 12], [8, 15]);
        const h = rDiff(d, rng, [3, 6], [4, 10], [6, 13]);
        const a = g * h;
        return buildRichQuestion({
          expression: `A = ${a} cm² · g = ${g} cm`,
          prompt: 'Berechne die Höhe h des Parallelogramms.',
          correctLabel: fmtUnit(h, 'cm'),
          wrongLabels: numericDistractors(h, [h * 2, a - g, h + 3], 'cm'),
          hint: 'h = A : g.',
          explain: `${a} : ${g} = ${h} cm.`,
          visual: {kind: 'parallelogram', baseLabel: `${g} cm`, heightLabel: 'h = ?'},
          tag: 'Umkehraufgabe',
          archetype: 'para-rev-h',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: h, unit: 'cm'},
          preferInput: true,
        });
      },
    },
    {
      archetype: 'para-perim',
      build: (rng, d) => {
        const a = rDiff(d, rng, [5, 9], [7, 14], [10, 18]);
        const b = rDiff(d, rng, [3, 6], [4, 9], [6, 12]);
        const u = 2 * (a + b);
        return buildRichQuestion({
          expression: `a = ${a} cm · b = ${b} cm`,
          prompt: 'Berechne den Umfang u des Parallelogramms.',
          correctLabel: fmtUnit(u, 'cm'),
          wrongLabels: numericDistractors(u, [a + b, a * b, 2 * a + b], 'cm'),
          hint: 'Gegenüberliegende Seiten sind gleich lang: u = 2 · (a + b).',
          explain: `2 · (${a} + ${b}) = ${u} cm.`,
          tag: 'Rechnen',
          archetype: 'para-perim',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: u, unit: 'cm'},
        });
      },
    },
    {
      archetype: 'para-alltag',
      build: (rng, d) => {
        const g = rng.pick([3, 4, 5]), h = rng.pick([5, 6]);
        const n = rng.pick([4, 6, 8]);
        return buildRichQuestion({
          expression: `${n} Schrägparkplätze · ${g} m breit · ${h} m tief`,
          story: `Auf einem Parkplatz gibt es ${n} schräge Stellplätze (Parallelogramme) mit g = ${g} m und h = ${h} m.`,
          prompt: 'Wie groß ist die gesamte Parkfläche?',
          correctLabel: fmtUnit(n * g * h, 'm²'),
          wrongLabels: numericDistractors(n * g * h, [g * h, (n * g * h) / 2, n * 2 * (g + h)], 'm²'),
          hint: 'Erst 1 Stellplatz (g · h), dann mal ' + n + '.',
          explain: `${n} · (${g} · ${h}) = ${n * g * h} m².`,
          visual: {kind: 'parallelogram', baseLabel: `${g} m`, heightLabel: `${h} m`},
          tag: 'Alltag',
          archetype: 'para-alltag',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: n * g * h, unit: 'm²'},
        });
      },
    },
    {
      archetype: 'para-angle',
      build: (rng, d) => {
        const alpha = rng.int(40, 80);
        const beta = 180 - alpha;
        return buildRichQuestion({
          expression: `Parallelogramm · α = ${alpha}°`,
          prompt: 'Wie groß ist der benachbarte Winkel β?',
          correctLabel: `${beta}°`,
          wrongLabels: numericDistractors(beta, [alpha, 90 - alpha, 360 - alpha], '°'),
          hint: 'Benachbarte Winkel im Parallelogramm ergeben zusammen 180°!',
          explain: `180° − ${alpha}° = ${beta}°.`,
          tag: 'Konzept',
          archetype: 'para-angle',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: beta, unit: '°'},
        });
      },
    },
  ];
}

function trapezFactories(): ArchetypeFactory[] {
  return [
    {
      archetype: 'trap-area',
      build: (rng, d) => {
        const c = rDiff(d, rng, [3, 6], [4, 9], [6, 12]);
        const a = c + rng.pick([2, 4, 6, 8]);
        const h = rDiff(d, rng, [2, 6], [4, 9], [5, 13]);
        const area = ((a + c) / 2) * h;
        return buildRichQuestion({
          expression: `Trapez · a=${a} cm, c=${c} cm, h=${h} cm`,
          prompt: 'Berechne den Flächeninhalt A.',
          correctLabel: fmtUnit(area, 'cm²'),
          wrongLabels: numericDistractors(area, [(a + c) * h, a * h, c * h, ((a - c) / 2) * h], 'cm²'),
          hint: 'A = ((a + c) : 2) · h.',
          explain: `((${a} + ${c}) : 2) · ${h} = ${(a + c) / 2} · ${h} = ${area} cm².`,
          visual: {kind: 'trapezoid', aLabel: `${a} cm`, cLabel: `${c} cm`, heightLabel: `${h} cm`},
          tag: 'Rechnen',
          archetype: 'trap-area',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: area, unit: 'cm²'},
        });
      },
    },
    {
      archetype: 'trap-mid',
      build: (rng, d) => {
        const c = rDiff(d, rng, [4, 8], [5, 11], [7, 15]);
        const a = c + rng.pick([2, 4, 6, 8]);
        const m = (a + c) / 2;
        return buildRichQuestion({
          expression: `a = ${a} cm · c = ${c} cm → m = ?`,
          prompt: 'Berechne die Länge der Mittelparallelen m im Trapez.',
          correctLabel: fmtUnit(m, 'cm'),
          wrongLabels: numericDistractors(m, [a + c, a - c, Math.round(m) + 2], 'cm'),
          hint: 'm ist genau der Durchschnitt von a und c: m = (a + c) : 2.',
          explain: `(${a} + ${c}) : 2 = ${m} cm.`,
          visual: {kind: 'trapezoid', aLabel: `${a} cm`, cLabel: `${c} cm`, heightLabel: 'h'},
          tag: 'Grafik',
          archetype: 'trap-mid',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: m, unit: 'cm'},
        });
      },
    },
    {
      archetype: 'trap-rev-h',
      build: (rng, d) => {
        const c = rng.int(4, 8), a = c + rng.pick([2, 4, 6]);
        const h = rDiff(d, rng, [3, 6], [4, 9], [6, 12]);
        const area = ((a + c) / 2) * h;
        return buildRichQuestion({
          expression: `A = ${area} cm² · a=${a} cm · c=${c} cm`,
          prompt: 'Berechne die Höhe h des Trapezes.',
          correctLabel: fmtUnit(h, 'cm'),
          wrongLabels: numericDistractors(h, [h * 2, Math.round(area / (a + c)), h + 3], 'cm'),
          hint: `Erst Mittelparallele m = (${a}+${c}):2 = ${(a + c) / 2}, dann h = A : m.`,
          explain: `${area} : ${(a + c) / 2} = ${h} cm.`,
          visual: {kind: 'trapezoid', aLabel: `${a} cm`, cLabel: `${c} cm`, heightLabel: 'h = ?'},
          tag: 'Umkehraufgabe',
          archetype: 'trap-rev-h',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: h, unit: 'cm'},
          preferInput: true,
        });
      },
    },
    {
      archetype: 'trap-roof',
      build: (rng, d) => {
        const a = rng.pick([10, 12, 14]), c = rng.pick([4, 6, 8]), h = rng.pick([4, 5, 6]);
        const area = ((a + c) / 2) * h;
        return buildRichQuestion({
          expression: `Dachfläche · unten ${a} m, oben ${c} m, h = ${h} m`,
          story: `Eine trapezförmige Dachseite ist unten ${a} m breit, oben ${c} m breit und hat die Höhe ${h} m.`,
          prompt: 'Wie viel m² Dachziegel werden benötigt?',
          correctLabel: fmtUnit(area, 'm²'),
          wrongLabels: numericDistractors(area, [(a + c) * h, a * h, c * h], 'm²'),
          hint: 'A = ((a + c) : 2) · h.',
          explain: `((${a} + ${c}) : 2) · ${h} = ${area} m².`,
          visual: {kind: 'trapezoid', aLabel: `${a} m`, cLabel: `${c} m`, heightLabel: `${h} m`},
          tag: 'Alltag',
          archetype: 'trap-roof',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: area, unit: 'm²'},
        });
      },
    },
    {
      archetype: 'trap-error',
      build: (rng, d) => buildRichQuestion({
        expression: 'Tim: A = (10 + 6) · 4 = 64 cm²',
        story: 'Tim berechnet die Fläche eines Trapezes (a = 10 cm, c = 6 cm, h = 4 cm).',
        prompt: 'Welcher Schritt fehlt?',
        correctLabel: 'Durch 2 teilen vergessen (richtig: 32 cm²)',
        wrongLabels: ['Er muss a − c rechnen', 'Er muss durch 4 teilen', 'Alles stimmt'],
        hint: 'Ein Trapez ist ein halbes Parallelogramm mit Grundseite (a + c).',
        explain: 'A = ((10 + 6) : 2) · 4 = 32 cm².',
        visual: {kind: 'trapezoid', aLabel: '10 cm', cLabel: '6 cm', heightLabel: '4 cm'},
        tag: 'Fehlersuche',
        archetype: 'trap-error',
        difficulty: d,
        rng,
        forceChoice: true,
      }),
    },
    {
      archetype: 'trap-rev-c',
      build: (rng, d) => {
        const a = rng.pick([10, 12, 14]), c = rng.pick([4, 6, 8]), h = rng.pick([4, 6]);
        const area = ((a + c) / 2) * h;
        return buildRichQuestion({
          expression: `A = ${area} cm² · a=${a} cm · h=${h} cm`,
          prompt: 'Finde die fehlende parallele Seite c.',
          correctLabel: fmtUnit(c, 'cm'),
          wrongLabels: numericDistractors(c, [a - c, (2 * area) / h, c + 4], 'cm'),
          hint: 'Rechne zuerst (2 · A) : h = a + c, dann ziehe a ab!',
          explain: `(2 · ${area}) : ${h} = ${a + c} → c = ${a + c} − ${a} = ${c} cm.`,
          visual: {kind: 'trapezoid', aLabel: `${a} cm`, cLabel: 'c = ?', heightLabel: `${h} cm`},
          tag: 'Umkehraufgabe',
          archetype: 'trap-rev-c',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: c, unit: 'cm'},
        });
      },
    },
  ];
}

function rauteFactories(): ArchetypeFactory[] {
  return [
    {
      archetype: 'rhom-area',
      build: (rng, d) => {
        const e = rDiff(d, rng, [4, 8], [6, 12], [8, 16]);
        const f = rng.pick([4, 6, 8, 10, 12]);
        const area = (e * f) / 2;
        return buildRichQuestion({
          expression: `Raute / Drachen · e=${e} cm, f=${f} cm`,
          prompt: 'Berechne den Flächeninhalt A aus den Diagonalen e und f.',
          correctLabel: fmtUnit(area, 'cm²'),
          wrongLabels: numericDistractors(area, [e * f, 2 * (e + f), e + f], 'cm²'),
          hint: 'A = (e · f) : 2.',
          explain: `(${e} · ${f}) : 2 = ${area} cm².`,
          visual: {kind: 'rhombus', d1Label: `${e} cm`, d2Label: `${f} cm`},
          tag: 'Rechnen',
          archetype: 'rhom-area',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: area, unit: 'cm²'},
        });
      },
    },
    {
      archetype: 'rhom-rev',
      build: (rng, d) => {
        const e = rng.pick([6, 8, 10, 12]), f = rng.pick([4, 6, 8, 10]);
        const area = (e * f) / 2;
        return buildRichQuestion({
          expression: `A = ${area} cm² · e = ${e} cm`,
          prompt: 'Wie lang ist die zweite Diagonale f?',
          correctLabel: fmtUnit(f, 'cm'),
          wrongLabels: numericDistractors(f, [Math.round(area / e), f * 2, f + 3], 'cm'),
          hint: 'f = (2 · A) : e.',
          explain: `(2 · ${area}) : ${e} = ${f} cm.`,
          visual: {kind: 'rhombus', d1Label: `${e} cm`, d2Label: 'f = ?'},
          tag: 'Umkehraufgabe',
          archetype: 'rhom-rev',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: f, unit: 'cm'},
          preferInput: true,
        });
      },
    },
    {
      archetype: 'rhom-kite',
      build: (rng, d) => {
        const e = rng.pick([60, 80, 100]), f = rng.pick([40, 50, 60]);
        const area = (e * f) / 2;
        return buildRichQuestion({
          expression: `Flugdrachen · Holzstäbe ${e} cm & ${f} cm`,
          story: `Ein Kinder-Flugdrachen wird über zwei senkrechte Stäbe (${e} cm und ${f} cm) gespannt.`,
          prompt: 'Wie groß ist die Folienfläche in cm²?',
          correctLabel: fmtUnit(area, 'cm²'),
          wrongLabels: numericDistractors(area, [e * f, 2 * (e + f), area / 2], 'cm²'),
          hint: 'Die Stäbe sind genau die Diagonalen e und f!',
          explain: `(${e} · ${f}) : 2 = ${area} cm².`,
          visual: {kind: 'rhombus', d1Label: `${e} cm`, d2Label: `${f} cm`},
          tag: 'Alltag',
          archetype: 'rhom-kite',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: area, unit: 'cm²'},
        });
      },
    },
    {
      archetype: 'rhom-perim',
      build: (rng, d) => {
        const a = rDiff(d, rng, [4, 9], [6, 14], [9, 20]);
        return buildRichQuestion({
          expression: `Raute · a = ${a} cm`,
          prompt: 'Berechne den Umfang u der Raute.',
          correctLabel: fmtUnit(4 * a, 'cm'),
          wrongLabels: numericDistractors(4 * a, [a * a, 2 * a, 3 * a], 'cm'),
          hint: 'In einer Raute sind alle 4 Seiten gleich lang!',
          explain: `4 · ${a} = ${4 * a} cm.`,
          tag: 'Rechnen',
          archetype: 'rhom-perim',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: 4 * a, unit: 'cm'},
        });
      },
    },
    {
      archetype: 'rhom-concept',
      build: (rng, d) => buildRichQuestion({
        expression: 'Diagonalen e und f',
        prompt: 'Wie schneiden sich die Diagonalen in Raute UND Drachenviereck immer?',
        correctLabel: 'Senkrecht im 90°-Winkel',
        wrongLabels: ['Parallel zueinander', 'Im 60°-Winkel', 'Sie schneiden sich nie'],
        hint: 'Genau deshalb gilt für beide A = (e · f) : 2.',
        explain: 'Die Diagonalen stehen immer orthogonal (90°) aufeinander.',
        visual: {kind: 'rhombus', d1Label: 'e', d2Label: 'f'},
        tag: 'Konzept',
        archetype: 'rhom-concept',
        difficulty: d,
        rng,
        forceChoice: true,
      }),
    },
    {
      archetype: 'rhom-pyth',
      build: (rng, d) => {
        const [p, q, a] = rng.pick(TRIPLES.slice(0, 3));
        return buildRichQuestion({
          expression: `Raute · e = ${2 * p} cm · f = ${2 * q} cm`,
          prompt: 'Wie lang ist eine äußere Seite a der Raute (Pythagoras mit halben Diagonalen)?',
          correctLabel: fmtUnit(a, 'cm'),
          wrongLabels: numericDistractors(a, [p + q, 2 * a, Math.abs(q - p)], 'cm'),
          hint: `Die halben Diagonalen ${p} cm und ${q} cm bilden ein rechtwinkliges Dreieck!`,
          explain: `a = √(${p}² + ${q}²) = ${a} cm.`,
          visual: {kind: 'rhombus', d1Label: `${2 * p} cm`, d2Label: `${2 * q} cm`},
          tag: 'Grafik',
          archetype: 'rhom-pyth',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: a, unit: 'cm'},
        });
      },
    },
  ];
}

// Kreis & Teilkreis
function kreisFactories(semiDefault = false): ArchetypeFactory[] {
  return [
    {
      archetype: 'circ-area',
      build: (rng, d) => {
        const r = rDiff(d, rng, [2, 6], [4, 9], [6, 13]);
        const c = semiDefault ? (r * r) / 2 : r * r;
        const rClean = semiDefault && r % 2 === 1 ? r + 1 : r;
        const val = semiDefault ? (rClean * rClean) / 2 : rClean * rClean;
        return buildRichQuestion({
          expression: `${semiDefault ? 'Halbkreis' : 'Kreis'} · r = ${rClean} cm`,
          prompt: `Berechne den Flächeninhalt A (${semiDefault ? 'Halbkreis, ' : ''}exakt mit π).`,
          correctLabel: piLbl(val, 'cm²'),
          wrongLabels: piWrong(val, [2 * rClean, rClean * rClean, rClean * 4, val * 2], 'cm²'),
          hint: semiDefault ? 'Halbkreis: A = (π · r²) : 2.' : 'Kreis: A = π · r².',
          explain: semiDefault ? `(π · ${rClean}²) : 2 = ${val}π cm².` : `π · ${rClean}² = ${val}π cm².`,
          visual: {kind: 'circle', radiusLabel: `${rClean} cm`, mode: semiDefault ? 'semi' : 'full'},
          tag: 'Rechnen',
          archetype: 'circ-area',
          difficulty: d,
          rng,
          answerSpec: {kind: 'piMultiple', coefficient: val, unit: 'cm²', quickKeys: ['π', ',']},
        });
      },
    },
    {
      archetype: 'circ-perim',
      build: (rng, d) => {
        const r = rDiff(d, rng, [3, 7], [5, 11], [7, 15]);
        const c = 2 * r;
        return buildRichQuestion({
          expression: `Kreis · r = ${r} cm`,
          prompt: 'Berechne den Kreisumfang u (exakt mit π).',
          correctLabel: piLbl(c, 'cm'),
          wrongLabels: piWrong(c, [r * r, r, 4 * r], 'cm'),
          hint: 'u = 2 · π · r = π · d.',
          explain: `2 · π · ${r} = ${c}π cm.`,
          visual: {kind: 'circle', radiusLabel: `${r} cm`, mode: 'full'},
          tag: 'Grafik',
          archetype: 'circ-perim',
          difficulty: d,
          rng,
          answerSpec: {kind: 'piMultiple', coefficient: c, unit: 'cm', quickKeys: ['π']},
        });
      },
    },
    {
      archetype: 'circ-semi-perim',
      build: (rng, d) => {
        const r = rng.pick([4, 6, 8, 10]);
        const approx = Math.round((Math.PI * r + 2 * r) * 10) / 10;
        return buildRichQuestion({
          expression: `Halbkreis · r = ${r} cm`,
          prompt: 'Berechne den GESAMTEN Umfang eines Halbkreises (Bogen + gerader Durchmesser, π ≈ 3,14, 1 Nachkommastelle)!',
          correctLabel: fmtUnit(approx, 'cm', 1),
          wrongLabels: numericDistractors(approx, [Math.round(Math.PI * r * 10) / 10, Math.round(2 * Math.PI * r * 10) / 10, Math.round((Math.PI * r + r) * 10) / 10], 'cm', 1),
          hint: 'u = π · r (Bogen) + 2 · r (gerade Kante)!',
          explain: `Bogen ≈ ${fmtDe(Math.PI * r, 1)} cm + Durchmesser ${2 * r} cm = ${fmtDe(approx, 1)} cm.`,
          visual: {kind: 'circle', radiusLabel: `${r} cm`, mode: 'semi'},
          tag: 'Fehlersuche',
          archetype: 'circ-semi-perim',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: approx, tolerance: 0.25, unit: 'cm'},
        });
      },
    },
    {
      archetype: 'circ-rev-r',
      build: (rng, d) => {
        const r = rDiff(d, rng, [3, 7], [5, 11], [8, 15]);
        return buildRichQuestion({
          expression: `A = ${r * r}π cm²`,
          prompt: 'Wie groß ist der Radius r dieses Kreises?',
          correctLabel: fmtUnit(r, 'cm'),
          wrongLabels: numericDistractors(r, [r * r, r * 2, Math.round((r * r) / 2)], 'cm'),
          hint: 'Teile durch π und ziehe die Quadratwurzel!',
          explain: `r = √${r * r} = ${r} cm.`,
          visual: {kind: 'circle', radiusLabel: 'r = ?', mode: 'full'},
          tag: 'Umkehraufgabe',
          archetype: 'circ-rev-r',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: r, unit: 'cm'},
          preferInput: true,
        });
      },
    },
    {
      archetype: 'circ-pizza',
      build: (rng, d) => buildRichQuestion({
        expression: '2× Pizza (d = 20 cm)   vs.   1× Pizza (d = 30 cm)',
        story: 'Zwei kleine Pizzen (je d = 20 cm) kosten genauso viel wie eine große Pizza (d = 30 cm).',
        prompt: 'Wo bekommst du mehr Pizza-Fläche?',
        correctLabel: '1 große Pizza (225π > 200π cm²)',
        wrongLabels: ['2 kleine Pizzen (400π > 300π)', 'Beide sind genau gleich groß', '2 kleine Pizzen (250π > 225π)'],
        hint: 'Rechne mit den Radien r₁ = 10 cm und r₂ = 15 cm!',
        explain: '2 · (10²π) = 200π cm². 1 · (15²π) = 225π cm² → die große Pizza ist größer!',
        steps: [
          {label: '2 kleine Pizzen', math: '2 · π · 10² = 200π cm²'},
          {label: '1 große Pizza', math: 'π · 15² = 225π cm²'},
        ],
        visual: {kind: 'circle', radiusLabel: '15 cm', mode: 'full'},
        tag: 'Alltag',
        archetype: 'circ-pizza',
        difficulty: d,
        rng,
        forceChoice: true,
      }),
    },
    {
      archetype: 'circ-quarter',
      build: (rng, d) => {
        const r = rng.pick([4, 6, 8, 10, 12]);
        const c = (r * r) / 4;
        return buildRichQuestion({
          expression: `Viertelkreis (90°) · r = ${r} cm`,
          prompt: 'Berechne den Flächeninhalt dieses Viertelkreises (mit π).',
          correctLabel: piLbl(c, 'cm²'),
          wrongLabels: piWrong(c, [r * r, (r * r) / 2, r / 2], 'cm²'),
          hint: '90° ist genau ¼ eines Vollkreises (360°).',
          explain: `(π · ${r}²) : 4 = ${c}π cm².`,
          visual: {kind: 'circle', radiusLabel: `${r} cm`, mode: 'semi'},
          tag: 'Vergleich',
          archetype: 'circ-quarter',
          difficulty: d,
          rng,
          answerSpec: {kind: 'piMultiple', coefficient: c, unit: 'cm²', quickKeys: ['π']},
        });
      },
    },
  ];
}

// Zusammengesetzte Flächen (L-Shape SVG!)
function lShapeFactories(): ArchetypeFactory[] {
  return [
    {
      archetype: 'l-sub',
      build: (rng, d) => {
        const ow = rDiff(d, rng, [8, 12], [10, 16], [12, 20]);
        const oh = rDiff(d, rng, [6, 10], [8, 13], [10, 16]);
        const cw = rng.int(2, Math.floor(ow / 2));
        const ch = rng.int(2, Math.floor(oh / 2));
        const area = ow * oh - cw * ch;
        return buildRichQuestion({
          expression: `Außen ${ow}×${oh} cm · Ausschnitt ${cw}×${ch} cm`,
          prompt: 'Berechne den Flächeninhalt A der L-Fläche (Ergänzungsmethode).',
          correctLabel: fmtUnit(area, 'cm²'),
          wrongLabels: numericDistractors(area, [ow * oh + cw * ch, ow * oh, 2 * (ow + oh)], 'cm²'),
          hint: 'Großes Rechteck minus fehlendes Eck-Rechteck!',
          explain: `${ow}·${oh} − ${cw}·${ch} = ${ow * oh} − ${cw * ch} = ${area} cm².`,
          steps: [
            {label: 'Großes Rechteck', math: `${ow} · ${oh} = ${ow * oh} cm²`},
            {label: 'Ausschnitt', math: `${cw} · ${ch} = ${cw * ch} cm²`},
            {label: 'Differenz', math: `${ow * oh} − ${cw * ch} = ${area} cm²`},
          ],
          visual: {kind: 'lShape', outerW: `${ow} cm`, outerH: `${oh} cm`, cutW: `${cw} cm`, cutH: `${ch} cm`, showSplit: false},
          tag: 'Grafik',
          archetype: 'l-sub',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: area, unit: 'cm²'},
        });
      },
    },
    {
      archetype: 'l-split',
      build: (rng, d) => {
        const ow = rDiff(d, rng, [8, 11], [10, 15], [12, 18]);
        const oh = rDiff(d, rng, [6, 9], [8, 12], [10, 15]);
        const cw = rng.int(3, Math.floor(ow / 2));
        const ch = rng.int(2, Math.floor(oh / 2));
        const area = ow * (oh - ch) + (ow - cw) * ch;
        return buildRichQuestion({
          expression: `L-Fläche zerlegen · ${ow}×${oh} m`,
          story: `Ein L-förmiges Wohnzimmer (${ow} m × ${oh} m, fehlende Ecke ${cw} m × ${ch} m) bekommt neuen Laminatboden.`,
          prompt: 'Wie viel m² Laminat werden verlegt?',
          correctLabel: fmtUnit(area, 'm²'),
          wrongLabels: numericDistractors(area, [ow * oh, ow * oh + cw * ch, area + cw], 'm²'),
          hint: 'Teile entlang der gestrichelten Linie in zwei Rechtecke (oder ergänze)!',
          explain: `${ow}·${oh - ch} + ${ow - cw}·${ch} = ${ow * (oh - ch)} + ${(ow - cw) * ch} = ${area} m².`,
          visual: {kind: 'lShape', outerW: `${ow} m`, outerH: `${oh} m`, cutW: `${cw} m`, cutH: `${ch} m`, showSplit: true},
          tag: 'Alltag',
          archetype: 'l-split',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: area, unit: 'm²'},
          preferInput: true,
        });
      },
    },
    {
      archetype: 'l-perim',
      build: (rng, d) => {
        const ow = rDiff(d, rng, [7, 11], [9, 15], [12, 19]);
        const oh = rDiff(d, rng, [5, 9], [7, 12], [9, 15]);
        const cw = rng.int(2, 4), ch = rng.int(2, 4);
        const u = 2 * (ow + oh);
        return buildRichQuestion({
          expression: `L-Fläche · außen ${ow}×${oh} cm · Ecke ${cw}×${ch} cm`,
          prompt: 'Trickfrage! Wie groß ist der UMFANG u der L-Fläche?',
          correctLabel: fmtUnit(u, 'cm'),
          wrongLabels: numericDistractors(u, [u - 2 * (cw + ch), u + 2 * (cw + ch), ow * oh - cw * ch], 'cm'),
          hint: 'Schiebe die beiden inneren Stufenkanten gedanklich nach außen – was entsteht?',
          explain: 'Die Stufenkanten sind zusammen genauso lang wie die fehlenden Außenkanten! Also u = 2 · (' + ow + ' + ' + oh + ') = ' + u + ' cm.',
          visual: {kind: 'lShape', outerW: `${ow} cm`, outerH: `${oh} cm`, cutW: `${cw} cm`, cutH: `${ch} cm`},
          tag: 'Vergleich',
          archetype: 'l-perim',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: u, unit: 'cm'},
        });
      },
    },
    {
      archetype: 'l-rev',
      build: (rng, d) => {
        const ow = 10, oh = 8;
        const cw = rng.pick([3, 4, 5]), ch = rng.pick([2, 3, 4]);
        const area = ow * oh - cw * ch;
        return buildRichQuestion({
          expression: `A = ${area} cm² · außen 10×8 cm · Ausschnitt-Breite ${cw} cm`,
          prompt: `Wie tief ist der Ausschnitt (x = ?)?`,
          correctLabel: fmtUnit(ch, 'cm'),
          wrongLabels: numericDistractors(ch, [cw * ch, oh - ch, ch + 2], 'cm'),
          hint: `Der Ausschnitt hat die Fläche 80 − ${area} = ${cw * ch} cm². Teile durch ${cw}!`,
          explain: `(80 − ${area}) : ${cw} = ${ch} cm.`,
          visual: {kind: 'lShape', outerW: '10 cm', outerH: '8 cm', cutW: `${cw} cm`, cutH: 'x = ?'},
          tag: 'Umkehraufgabe',
          archetype: 'l-rev',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: ch, unit: 'cm'},
          preferInput: true,
        });
      },
    },
    {
      archetype: 'l-house-wall',
      build: (rng, d) => {
        const w = rng.pick([6, 8, 10]), hw = rng.pick([3, 4]), hr = rng.pick([2, 3]);
        const tot = w * hw + (w * hr) / 2;
        return buildRichQuestion({
          expression: `Giebelwand · ${w}×${hw} m + Dreieck h=${hr} m`,
          story: `Eine Haus-Giebelwand besteht aus einem Rechteck (${w}×${hw} m) und einem Giebel-Dreieck (h = ${hr} m).`,
          prompt: 'Wie viel m² Wandfläche werden gestrichen?',
          correctLabel: fmtUnit(tot, 'm²'),
          wrongLabels: numericDistractors(tot, [w * (hw + hr), w * hw, (w * hr) / 2], 'm²'),
          hint: 'Rechteck + Dreieck.',
          explain: `${w * hw} + ${(w * hr) / 2} = ${tot} m².`,
          tag: 'Alltag',
          archetype: 'l-house-wall',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: tot, unit: 'm²'},
        });
      },
    },
    {
      archetype: 'l-error',
      build: (rng, d) => buildRichQuestion({
        expression: 'Lena: A = 12·8 + 4·3 = 108 cm²',
        story: 'Aus einem 12×8-cm-Blech wird eine 4×3-cm-Ecke herausgeschnitten. Lena addiert 96 + 12.',
        prompt: 'Welcher Fehler steckt darin?',
        correctLabel: 'Ausschnitt muss subtrahiert werden: 96 − 12 = 84 cm²',
        wrongLabels: ['Sie hätte durch 2 teilen müssen', 'Die Außenfläche ist 40 cm²', 'Alles stimmt'],
        hint: 'Herausschneiden bedeutet weniger Fläche!',
        explain: '96 − 12 = 84 cm².',
        visual: {kind: 'lShape', outerW: '12 cm', outerH: '8 cm', cutW: '4 cm', cutH: '3 cm'},
        tag: 'Fehlersuche',
        archetype: 'l-error',
        difficulty: d,
        rng,
        forceChoice: true,
      }),
    },
  ];
}

// Winkel (angle SVG!)
function winkelFactories(): ArchetypeFactory[] {
  return [
    {
      archetype: 'ang-type',
      build: (rng, d) => {
        const pick = rng.pick([
          {deg: rng.int(20, 75), name: 'Spitzer Winkel', w: ['Stumpfer Winkel', 'Rechter Winkel', 'Gestreckter Winkel']},
          {deg: 90, name: 'Rechter Winkel', w: ['Spitzer Winkel', 'Stumpfer Winkel', 'Gestreckter Winkel']},
          {deg: rng.int(105, 165), name: 'Stumpfer Winkel', w: ['Spitzer Winkel', 'Überstumpfer Winkel', 'Rechter Winkel']},
          {deg: 180, name: 'Gestreckter Winkel', w: ['Rechter Winkel', 'Vollwinkel', 'Stumpfer Winkel']},
        ]);
        return buildRichQuestion({
          expression: `α = ${pick.deg}°`,
          prompt: 'Wie heißt diese Winkelart?',
          correctLabel: pick.name,
          wrongLabels: pick.w,
          hint: 'Spitz < 90°, recht = 90°, stumpf 90°–180°, gestreckt = 180°.',
          explain: `${pick.deg}° ist ein: ${pick.name}.`,
          visual: {kind: 'angle', degrees: pick.deg, label: `${pick.deg}°`, variant: 'single'},
          tag: 'Grafik',
          archetype: 'ang-type',
          difficulty: d,
          rng,
          forceChoice: true,
        });
      },
    },
    {
      archetype: 'ang-supp',
      build: (rng, d) => {
        const alpha = rng.int(35, 145);
        const beta = 180 - alpha;
        return buildRichQuestion({
          expression: `Nebenwinkel · α = ${alpha}° → β = ?`,
          prompt: 'Berechne den Nebenwinkel β an der Geraden.',
          correctLabel: `${beta}°`,
          wrongLabels: numericDistractors(beta, [alpha, Math.abs(90 - alpha), 360 - alpha], '°'),
          hint: 'Nebenwinkel ergeben zusammen immer 180°!',
          explain: `180° − ${alpha}° = ${beta}°.`,
          visual: {kind: 'angle', degrees: alpha, label: `${alpha}°`, variant: 'supplementary', secondLabel: 'β = ?'},
          tag: 'Grafik',
          archetype: 'ang-supp',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: beta, unit: '°'},
          preferInput: true,
        });
      },
    },
    {
      archetype: 'ang-vert',
      build: (rng, d) => {
        const alpha = rng.int(30, 140);
        return buildRichQuestion({
          expression: `Geradenkreuzung · α = ${alpha}°`,
          prompt: 'Wie groß ist der gegenüberliegende Scheitelwinkel γ?',
          correctLabel: `${alpha}°`,
          wrongLabels: numericDistractors(alpha, [180 - alpha, 90, Math.round(alpha / 2)], '°'),
          hint: 'Scheitelwinkel liegen sich gegenüber und sind immer gleich groß!',
          explain: `γ = α = ${alpha}°.`,
          visual: {kind: 'angle', degrees: alpha, label: `${alpha}°`, variant: 'vertical', secondLabel: 'γ = ?'},
          tag: 'Konzept',
          archetype: 'ang-vert',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: alpha, unit: '°'},
        });
      },
    },
    {
      archetype: 'ang-clock',
      build: (rng, d) => {
        const hr = rng.pick([1, 2, 3, 4, 5, 6]);
        const deg = hr * 30;
        return buildRichQuestion({
          expression: `Analoguhr: ${hr}:00 Uhr`,
          story: `Es ist genau ${hr}:00 Uhr (Minutenzeiger auf der 12).`,
          prompt: 'Welchen kleineren Winkel bilden Stunden- und Minutenzeiger?',
          correctLabel: `${deg}°`,
          wrongLabels: numericDistractors(deg, [hr * 15, hr * 45, 360 - deg], '°'),
          hint: 'Jede Stunde auf dem Zifferblatt entspricht 360° : 12 = 30°!',
          explain: `${hr} · 30° = ${deg}°.`,
          visual: {kind: 'angle', degrees: deg, label: '?'},
          tag: 'Alltag',
          archetype: 'ang-clock',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: deg, unit: '°'},
        });
      },
    },
    {
      archetype: 'ang-quad',
      build: (rng, d) => {
        const a = rng.int(65, 110), b = rng.int(70, 105), c = rng.int(60, 100);
        const w = 360 - a - b - c;
        return buildRichQuestion({
          expression: `Viereck · α=${a}°, β=${b}°, γ=${c}°`,
          prompt: 'Berechne den vierten Winkel δ im Viereck.',
          correctLabel: `${w}°`,
          wrongLabels: numericDistractors(w, [Math.abs(180 - a - b), w + 20, w - 15], '°'),
          hint: 'Die Winkelsumme in jedem Viereck ist 360°.',
          explain: `360° − (${a}° + ${b}° + ${c}°) = ${w}°.`,
          tag: 'Umkehraufgabe',
          archetype: 'ang-quad',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: w, unit: '°'},
        });
      },
    },
    {
      archetype: 'ang-tri',
      build: (rng, d) => {
        const a = rng.int(30, 75), b = rng.int(35, 70);
        const c = 180 - a - b;
        return buildRichQuestion({
          expression: `Dreieck · α = ${a}°, β = ${b}°`,
          prompt: 'Wie groß ist der dritte Winkel γ?',
          correctLabel: `${c}°`,
          wrongLabels: numericDistractors(c, [a + b, 360 - a - b, 90 - a], '°'),
          hint: 'Winkelsumme im Dreieck = 180°.',
          explain: `180° − ${a}° − ${b}° = ${c}°.`,
          tag: 'Rechnen',
          archetype: 'ang-tri',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: c, unit: '°'},
        });
      },
    },
  ];
}

// Koordinatensystem
function koordinateFactories(): ArchetypeFactory[] {
  return [
    {
      archetype: 'coord-quad',
      build: (rng, d) => {
        const x = rng.pick([-4, -3, -2, -1, 1, 2, 3, 4]);
        const y = rng.pick([-4, -3, -2, -1, 1, 2, 3, 4]);
        const q = x > 0 && y > 0 ? 'I. Quadrant' : x < 0 && y > 0 ? 'II. Quadrant' : x < 0 && y < 0 ? 'III. Quadrant' : 'IV. Quadrant';
        const all = ['I. Quadrant', 'II. Quadrant', 'III. Quadrant', 'IV. Quadrant'];
        return buildRichQuestion({
          expression: `P(${x} | ${y})`,
          prompt: 'In welchem Quadranten liegt der Punkt P?',
          correctLabel: q,
          wrongLabels: all.filter((v) => v !== q),
          hint: 'I (+|+), II (−|+), III (−|−), IV (+|−) – gegen den Uhrzeigersinn!',
          explain: `P(${x}|${y}) liegt im ${q}.`,
          visual: {kind: 'coordinate', x, y, label: `P(${x}|${y})`},
          tag: 'Grafik',
          archetype: 'coord-quad',
          difficulty: d,
          rng,
          forceChoice: true,
        });
      },
    },
    {
      archetype: 'coord-reflect-x',
      build: (rng, d) => {
        const x = rng.pick([-3, -2, 2, 3, 4]), y = rng.pick([-3, -2, 1, 2, 3]);
        return buildRichQuestion({
          expression: `P(${x} | ${y}) an x-Achse spiegeln`,
          prompt: 'Welche Koordinaten hat der Bildpunkt P′?',
          correctLabel: `P′(${x} | ${-y})`,
          wrongLabels: [`P′(${-x} | ${y})`, `P′(${-x} | ${-y})`, `P′(${y} | ${x})`, `P′(${x} | ${y})`, `P′(${x + 1} | ${-y})`],
          hint: 'Beim Spiegeln an der x-Achse bleibt x gleich und y ändert sein Vorzeichen!',
          explain: `P(${x}|${y}) → P′(${x}|${-y}).`,
          visual: {kind: 'coordinate', x, y, label: 'P'},
          tag: 'Konzept',
          archetype: 'coord-reflect-x',
          difficulty: d,
          rng,
          forceChoice: true,
        });
      },
    },
    {
      archetype: 'coord-reflect-y',
      build: (rng, d) => {
        const x = rng.pick([-4, -3, -2, 2, 3]), y = rng.pick([-3, -1, 2, 3, 4]);
        return buildRichQuestion({
          expression: `P(${x} | ${y}) an y-Achse spiegeln`,
          prompt: 'Welche Koordinaten hat der Bildpunkt P′?',
          correctLabel: `P′(${-x} | ${y})`,
          wrongLabels: [`P′(${x} | ${-y})`, `P′(${-x} | ${-y})`, `P′(${y} | ${x})`, `P′(${x} | ${y})`, `P′(${-x + 1} | ${y})`],
          hint: 'Beim Spiegeln an der y-Achse bleibt y gleich und x ändert sein Vorzeichen!',
          explain: `P(${x}|${y}) → P′(${-x}|${y}).`,
          visual: {kind: 'coordinate', x, y, label: 'P'},
          tag: 'Konzept',
          archetype: 'coord-reflect-y',
          difficulty: d,
          rng,
          forceChoice: true,
        });
      },
    },
    {
      archetype: 'coord-dist',
      build: (rng, d) => {
        const x1 = rng.int(-3, 2), dx = rng.int(3, 6), y = rng.int(-2, 3);
        const x2 = x1 + dx;
        return buildRichQuestion({
          expression: `A(${x1} | ${y}) und B(${x2} | ${y})`,
          prompt: 'Wie groß ist der Abstand zwischen A und B?',
          correctLabel: `${dx} E`,
          wrongLabels: numericDistractors(dx, [Math.abs(x1 + x2), dx + 2, Math.abs(y)], 'E'),
          hint: 'Beide Punkte haben dasselbe y – ziehe die x-Werte voneinander ab!',
          explain: `${x2} − (${x1}) = ${dx} Einheiten.`,
          visual: {kind: 'coordinate', x: Math.max(-4, Math.min(4, x2)), y, label: 'B'},
          tag: 'Rechnen',
          archetype: 'coord-dist',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: dx, unit: 'E'},
        });
      },
    },
    {
      archetype: 'coord-mid',
      build: (rng, d) => {
        const x1 = rng.pick([-4, -2, 0, 2]), x2 = x1 + rng.pick([2, 4, 6]);
        const y1 = rng.pick([-2, 0, 2]), y2 = y1 + rng.pick([2, 4]);
        const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
        return buildRichQuestion({
          expression: `A(${x1} | ${y1}), B(${x2} | ${y2})`,
          prompt: 'Wo liegt der Mittelpunkt M der Strecke AB?',
          correctLabel: `M(${mx} | ${my})`,
          wrongLabels: [`M(${x1 + x2} | ${y1 + y2})`, `M(${my} | ${mx})`, `M(${mx + 1} | ${my})`, `M(${mx} | ${my + 1})`, `M(${mx - 1} | ${my})`],
          hint: 'Bilde den Durchschnitt von x und von y: ((x₁+x₂):2 | (y₁+y₂):2).',
          explain: `M = ((${x1}+${x2})/2 | (${y1}+${y2})/2) = (${mx}|${my}).`,
          tag: 'Umkehraufgabe',
          archetype: 'coord-mid',
          difficulty: d,
          rng,
          forceChoice: true,
        });
      },
    },
    {
      archetype: 'coord-shift',
      build: (rng, d) => {
        const x = rng.int(-2, 2), y = rng.int(-2, 2);
        const dx = rng.int(1, 3), dy = rng.int(1, 3);
        return buildRichQuestion({
          expression: `Start P(${x} | ${y})`,
          story: `Ein Roboter startet bei P(${x}|${y}) und fährt ${dx} nach rechts und ${dy} nach oben.`,
          prompt: 'Bei welchen Koordinaten landet er?',
          correctLabel: `(${x + dx} | ${y + dy})`,
          wrongLabels: [`(${x - dx} | ${y + dy})`, `(${x + dy} | ${y + dx})`, `(${x + dx} | ${y - dy})`, `(${x - dx} | ${y - dy})`, `(${x + dx + 1} | ${y + dy})`],
          hint: 'Rechts = x plus, oben = y plus.',
          explain: `(${x}+${dx} | ${y}+${dy}) = (${x + dx}|${y + dy}).`,
          visual: {kind: 'coordinate', x, y, label: 'Start'},
          tag: 'Alltag',
          archetype: 'coord-shift',
          difficulty: d,
          rng,
          forceChoice: true,
        });
      },
    },
  ];
}

// Spezialthemen: Katheten-/Höhensatz, Strahlensätze, Thales, Trigonometrie, Ähnlichkeit, Vierecksarten, Tangram, Formeln
function euclidFactories(): ArchetypeFactory[] {
  const pairs: Array<[number, number, number]> = [[2, 8, 4], [4, 9, 6], [3, 12, 6], [4, 16, 8], [9, 16, 12], [2, 18, 6]];
  return [
    {
      archetype: 'euc-h',
      build: (rng, d) => {
        const [p, q, h] = rng.pick(pairs);
        return buildRichQuestion({
          expression: `Höhensatz · p = ${p} cm, q = ${q} cm`,
          prompt: 'Berechne die Höhe h im rechtwinkligen Dreieck (h² = p · q).',
          correctLabel: fmtUnit(h, 'cm'),
          wrongLabels: numericDistractors(h, [p * q, p + q, Math.round((p + q) / 2)], 'cm'),
          hint: 'h = √(p · q).',
          explain: `h = √(${p} · ${q}) = √${p * q} = ${h} cm.`,
          visual: {kind: 'rightTriangle', aLabel: 'a', bLabel: 'b', cLabel: `p=${p}, q=${q}`, highlight: 'h'},
          tag: 'Rechnen',
          archetype: 'euc-h',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: h, unit: 'cm'},
        });
      },
    },
    {
      archetype: 'euc-kat',
      build: (rng, d) => {
        const [p, c, a] = rng.pick([[4, 9, 6], [2, 8, 4], [4, 16, 8], [9, 16, 12], [5, 20, 10]]);
        return buildRichQuestion({
          expression: `Kathetensatz · c = ${c} cm, p = ${p} cm`,
          prompt: 'Berechne die Kathete a (a² = c · p).',
          correctLabel: fmtUnit(a, 'cm'),
          wrongLabels: numericDistractors(a, [c * p, c - p, c + p], 'cm'),
          hint: 'a = √(c · p).',
          explain: `a = √(${c} · ${p}) = √${c * p} = ${a} cm.`,
          visual: {kind: 'rightTriangle', aLabel: 'a = ?', bLabel: 'b', cLabel: `c = ${c} cm`},
          tag: 'Rechnen',
          archetype: 'euc-kat',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: a, unit: 'cm'},
          preferInput: true,
        });
      },
    },
    {
      archetype: 'euc-rev-q',
      build: (rng, d) => {
        const [p, q, h] = rng.pick(pairs);
        return buildRichQuestion({
          expression: `h = ${h} cm · p = ${p} cm → q = ?`,
          prompt: 'Stelle den Höhensatz um und berechne q.',
          correctLabel: fmtUnit(q, 'cm'),
          wrongLabels: numericDistractors(q, [h * h, Math.round(h / p), q + 3], 'cm'),
          hint: 'q = h² : p.',
          explain: `${h}² : ${p} = ${h * h} : ${p} = ${q} cm.`,
          visual: {kind: 'rightTriangle', aLabel: 'a', bLabel: 'b', cLabel: `p=${p}, q=?`, highlight: 'h'},
          tag: 'Umkehraufgabe',
          archetype: 'euc-rev-q',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: q, unit: 'cm'},
        });
      },
    },
    {
      archetype: 'euc-area',
      build: (rng, d) => {
        const [p, q, h] = rng.pick(pairs);
        const c = p + q;
        const area = (c * h) / 2;
        return buildRichQuestion({
          expression: `p = ${p} cm · q = ${q} cm · h = ${h} cm`,
          prompt: 'Wie groß ist der Flächeninhalt A des gesamten Dreiecks?',
          correctLabel: fmtUnit(area, 'cm²'),
          wrongLabels: numericDistractors(area, [c * h, p * q, h * h], 'cm²'),
          hint: 'Die Hypotenuse ist c = p + q, also A = (c · h) : 2.',
          explain: `c = ${c} cm → A = (${c} · ${h}) : 2 = ${area} cm².`,
          tag: 'Alltag',
          archetype: 'euc-area',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: area, unit: 'cm²'},
        });
      },
    },
    {
      archetype: 'euc-concept',
      build: (rng, d) => buildRichQuestion({
        expression: 'Höhensatz: h² = p · q',
        prompt: 'Für welche Dreiecke gelten Katheten- und Höhensatz?',
        correctLabel: 'Nur für rechtwinklige Dreiecke',
        wrongLabels: ['Für alle Dreiecke', 'Nur für gleichseitige Dreiecke', 'Nur für stumpfwinklige Dreiecke'],
        hint: 'Beide gehören zur Satzgruppe des Pythagoras!',
        explain: 'Sie gelten nur im rechtwinkligen Dreieck (rechter Winkel bei C).',
        tag: 'Konzept',
        archetype: 'euc-concept',
        difficulty: d,
        rng,
        forceChoice: true,
      }),
    },
  ];
}

function strahlenAehnlichFactories(): ArchetypeFactory[] {
  return [
    {
      archetype: 'sim-scale-len',
      build: (rng, d) => {
        const a = rng.int(3, 8), k = rng.pick([2, 3, 4, 1.5, 2.5]);
        const res = a * k;
        return buildRichQuestion({
          expression: `Seite a = ${a} cm · Faktor k = ${fmtDe(k)}`,
          prompt: 'Eine Figur wird mit Faktor k gestreckt. Wie lang ist die Bildseite a′?',
          correctLabel: fmtUnit(res, 'cm'),
          wrongLabels: numericDistractors(res, [a + k, a * k * k, res + 2], 'cm'),
          hint: 'Längen werden einfach mit k multipliziert.',
          explain: `${a} · ${fmtDe(k)} = ${fmtDe(res)} cm.`,
          tag: 'Rechnen',
          archetype: 'sim-scale-len',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: res, unit: 'cm'},
        });
      },
    },
    {
      archetype: 'sim-scale-area',
      build: (rng, d) => {
        const area = rng.pick([6, 8, 10, 12, 15]), k = rng.pick([2, 3, 4]);
        const res = area * k * k;
        return buildRichQuestion({
          expression: `A = ${area} cm² · Streckfaktor k = ${k}`,
          prompt: 'Wie groß ist der Flächeninhalt A′ der vergrößerten, ähnlichen Figur?',
          correctLabel: fmtUnit(res, 'cm²'),
          wrongLabels: numericDistractors(res, [area * k, area + k * k, area * k * 2], 'cm²'),
          hint: 'Flächen wachsen quadratisch mit k² (nicht nur mit k)!',
          explain: `A′ = A · k² = ${area} · ${k * k} = ${res} cm².`,
          tag: 'Vergleich',
          archetype: 'sim-scale-area',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: res, unit: 'cm²'},
          preferInput: true,
        });
      },
    },
    {
      archetype: 'sim-ray-tree',
      build: (rng, d) => {
        const stickH = 2, stickS = rng.pick([1, 2, 3]);
        const factor = rng.int(3, 6);
        const treeS = stickS * factor;
        const treeH = stickH * factor;
        return buildRichQuestion({
          expression: `Stab ${stickH} m (Schatten ${stickS} m) · Baum-Schatten ${treeS} m`,
          story: `Ein ${stickH} m langer Stab wirft einen ${stickS} m langen Schatten. Zur gleichen Zeit wirft ein Baum einen ${treeS} m langen Schatten.`,
          prompt: 'Wie hoch ist der Baum? (Strahlensatz)',
          correctLabel: fmtUnit(treeH, 'm'),
          wrongLabels: numericDistractors(treeH, [treeS, treeH + stickH, Math.round(treeS / stickH)], 'm'),
          hint: 'Verhältnisgleichung: h / Schatten_Baum = 2 / Schatten_Stab.',
          explain: `Schatten ist ${factor}-mal so lang → Baum ist ${factor} · ${stickH} = ${treeH} m hoch.`,
          tag: 'Alltag',
          archetype: 'sim-ray-tree',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: treeH, unit: 'm'},
        });
      },
    },
    {
      archetype: 'sim-find-k',
      build: (rng, d) => {
        const a = rng.int(3, 7), k = rng.pick([2, 3, 4, 5]);
        return buildRichQuestion({
          expression: `Original a = ${a} cm · Bild a′ = ${a * k} cm`,
          prompt: 'Wie groß ist der Ähnlichkeits- / Streckfaktor k?',
          correctLabel: `k = ${k}`,
          wrongLabels: [`k = ${a * k - a}`, `k = ${k * k}`, `k = ${k + 1}`, `k = ${k + 2}`, `k = ${Math.max(1, k - 1)}`],
          hint: 'k = Bildlänge : Originallänge (a′ : a).',
          explain: `${a * k} : ${a} = ${k}.`,
          tag: 'Umkehraufgabe',
          archetype: 'sim-find-k',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: k},
        });
      },
    },
    {
      archetype: 'sim-map',
      build: (rng, d) => {
        const cm = rng.int(3, 9);
        const km = cm * 0.5; // 1 : 50 000 -> 1 cm = 500 m = 0,5 km
        return buildRichQuestion({
          expression: `Maßstab 1 : 50 000 · Karte: ${cm} cm`,
          story: `Auf einer Wanderkarte (Maßstab 1 : 50 000, also 1 cm ≙ 500 m) ist ein Weg ${cm} cm lang.`,
          prompt: 'Wie lang ist der Weg in Wirklichkeit (in km)?',
          correctLabel: fmtUnit(km, 'km', 1),
          wrongLabels: numericDistractors(km, [cm * 5, cm * 50, km * 2], 'km', 1),
          hint: 'Multipliziere mit 0,5 km (500 m).',
          explain: `${cm} · 500 m = ${cm * 500} m = ${fmtDe(km, 1)} km.`,
          tag: 'Einheiten',
          archetype: 'sim-map',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: km, unit: 'km'},
        });
      },
    },
  ];
}

function trigFactories(): ArchetypeFactory[] {
  return [
    {
      archetype: 'trig-ratio',
      build: (rng, d) => {
        const it = rng.pick([
          {fn: 'sin(α)', r: 'Gegenkathete / Hypotenuse', w: ['Ankathete / Hypotenuse', 'Gegenkathete / Ankathete', 'Hypotenuse / Gegenkathete']},
          {fn: 'cos(α)', r: 'Ankathete / Hypotenuse', w: ['Gegenkathete / Hypotenuse', 'Gegenkathete / Ankathete', 'Ankathete / Gegenkathete']},
          {fn: 'tan(α)', r: 'Gegenkathete / Ankathete', w: ['Ankathete / Hypotenuse', 'Gegenkathete / Hypotenuse', 'Hypotenuse / Ankathete']},
        ]);
        return buildRichQuestion({
          expression: `${it.fn} = ?`,
          prompt: 'Welches Seitenverhältnis gilt im rechtwinkligen Dreieck?',
          correctLabel: it.r,
          wrongLabels: it.w,
          hint: 'Merkspruch: GAGA Hühnerhof AG!',
          explain: `${it.fn} = ${it.r}.`,
          visual: {kind: 'rightTriangle', aLabel: 'Gegenk.', bLabel: 'Ank.', cLabel: 'Hyp.'},
          tag: 'Konzept',
          archetype: 'trig-ratio',
          difficulty: d,
          rng,
          forceChoice: true,
        });
      },
    },
    {
      archetype: 'trig-345',
      build: (rng, d) => {
        const mode = rng.pick(['sin', 'cos', 'tan'] as const);
        const val = mode === 'sin' ? 0.6 : mode === 'cos' ? 0.8 : 0.75;
        const label = mode === 'sin' ? '0,6 (3/5)' : mode === 'cos' ? '0,8 (4/5)' : '0,75 (3/4)';
        return buildRichQuestion({
          expression: `3-4-5-Dreieck · ${mode}(α) = ?`,
          prompt: `Gegenkathete a = 3, Ankathete b = 4, Hypotenuse c = 5. Berechne ${mode}(α)!`,
          correctLabel: label,
          wrongLabels: ['0,6 (3/5)', '0,8 (4/5)', '0,75 (3/4)', '1,25 (5/4)'].filter((x) => x !== label),
          hint: mode === 'sin' ? '3 : 5' : mode === 'cos' ? '4 : 5' : '3 : 4',
          explain: `${mode}(α) = ${label}.`,
          visual: {kind: 'rightTriangle', aLabel: '3 cm', bLabel: '4 cm', cLabel: '5 cm'},
          tag: 'Rechnen',
          archetype: 'trig-345',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: val, tolerance: 0.01},
        });
      },
    },
    {
      archetype: 'trig-special',
      build: (rng, d) => {
        const it = rng.pick([
          {e: 'sin(30°)', v: 0.5, lbl: '0,5', w: ['1', '0,87', '0,71']},
          {e: 'cos(60°)', v: 0.5, lbl: '0,5', w: ['1', '0,87', '0']},
          {e: 'tan(45°)', v: 1, lbl: '1', w: ['0,5', '0', '2']},
          {e: 'sin(90°)', v: 1, lbl: '1', w: ['0', '0,5', '90']},
        ]);
        return buildRichQuestion({
          expression: `${it.e} = ?`,
          prompt: 'Welchen exakten Wert hat dieser besondere Winkel?',
          correctLabel: it.lbl,
          wrongLabels: it.w,
          hint: 'Denke an das halbe gleichseitige (30°/60°) oder gleichschenklige (45°) Dreieck.',
          explain: `${it.e} = ${it.lbl}.`,
          tag: 'Rechnen',
          archetype: 'trig-special',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: it.v},
        });
      },
    },
    {
      archetype: 'trig-ramp',
      build: (rng, d) => {
        const len = rng.pick([6, 8, 10, 12, 14]);
        const h = len * 0.5; // sin(30°) = 0.5!
        return buildRichQuestion({
          expression: `Rampe ${len} m · Steigungswinkel 30°`,
          story: `Eine ${len} m lange schräge Rampe steigt im Winkel α = 30° an (sin(30°) = 0,5).`,
          prompt: 'Welchen Höhenunterschied h überwindet sie?',
          correctLabel: fmtUnit(h, 'm'),
          wrongLabels: numericDistractors(h, [len, len * 2, h + 2], 'm'),
          hint: 'h = Hypotenuse · sin(30°) = Länge · 0,5.',
          explain: `${len} · 0,5 = ${h} m.`,
          visual: {kind: 'rightTriangle', aLabel: 'h = ?', bLabel: 'b', cLabel: `${len} m`},
          tag: 'Alltag',
          archetype: 'trig-ramp',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: h, unit: 'm'},
          preferInput: true,
        });
      },
    },
    {
      archetype: 'trig-45',
      build: (rng, d) => {
        const dist = rng.pick([12, 15, 18, 24, 30]);
        return buildRichQuestion({
          expression: `Abstand ${dist} m · Blickwinkel 45°`,
          story: `Du stehst ${dist} m von einem Turm entfernt und siehst seine Spitze genau unter 45° (tan(45°) = 1).`,
          prompt: 'Wie hoch ist der Turm (ohne Augenhöhe)?',
          correctLabel: fmtUnit(dist, 'm'),
          wrongLabels: numericDistractors(dist, [dist / 2, dist * 2, dist + 5], 'm'),
          hint: 'Bei 45° sind Gegen- und Ankathete exakt gleich lang!',
          explain: `h = ${dist} · tan(45°) = ${dist} · 1 = ${dist} m.`,
          tag: 'Alltag',
          archetype: 'trig-45',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: dist, unit: 'm'},
        });
      },
    },
  ];
}

function conceptGeoFactories(mode: 'viereck' | 'thales' | 'tangram' | 'formeln' | 'abbildung' | 'konstruktion'): ArchetypeFactory[] {
  if (mode === 'viereck') {
    return [
      {
        archetype: 'quad-class',
        build: (rng, d) => {
          const it = rng.pick([
            {e: '4 gleich lange Seiten, 4 rechte Winkel', r: 'Quadrat', w: ['Raute', 'Rechteck', 'Trapez']},
            {e: '4 gleich lange Seiten, Winkel NICHT 90°', r: 'Raute (Rhombus)', w: ['Quadrat', 'Rechteck', 'Drachen']},
            {e: 'Genau ein Paar paralleler Seiten', r: 'Trapez', w: ['Parallelogramm', 'Rechteck', 'Raute']},
            {e: '2 Paar paralleler Seiten, keine rechten Winkel', r: 'Parallelogramm', w: ['Trapez', 'Drachen', 'Rechteck']},
          ]);
          return buildRichQuestion({
            expression: it.e,
            prompt: 'Welches Viereck passt zu dieser Beschreibung?',
            correctLabel: it.r,
            wrongLabels: it.w,
            hint: 'Prüfe Seitenlängen, Parallelität und 90°-Winkel.',
            explain: `${it.e} → ${it.r}.`,
            tag: 'Konzept',
            archetype: 'quad-class',
            difficulty: d,
            rng,
            forceChoice: true,
          });
        },
      },
      winkelFactories()[4],
      rechteckFactories()[0],
      parallelogrammFactories()[0],
      trapezFactories()[0],
      rauteFactories()[0],
    ];
  }
  if (mode === 'thales') {
    return [
      {
        archetype: 'thal-90',
        build: (rng, d) => buildRichQuestion({
          expression: 'C liegt auf dem Halbkreis über AB',
          prompt: 'Wie groß ist der Winkel γ bei C nach dem Satz des Thales?',
          correctLabel: '90° (immer ein rechter Winkel)',
          wrongLabels: ['60°', '45°', '180°'],
          hint: 'Jedes Dreieck im Halbkreis über dem Durchmesser ist rechtwinklig!',
          explain: 'Nach dem Satz des Thales gilt immer γ = 90°.',
          visual: {kind: 'circle', radiusLabel: 'r', mode: 'semi'},
          tag: 'Konzept',
          archetype: 'thal-90',
          difficulty: d,
          rng,
          answerSpec: {kind: 'number', value: 90, unit: '°'},
        }),
      },
      {
        archetype: 'thal-beta',
        build: (rng, d) => {
          const alpha = rng.int(18, 72);
          const beta = 90 - alpha;
          return buildRichQuestion({
            expression: `Thaleskreis · α = ${alpha}° → β = ?`,
            prompt: 'C liegt auf dem Thaleskreis über AB. Berechne β!',
            correctLabel: `${beta}°`,
            wrongLabels: numericDistractors(beta, [180 - alpha, alpha, 90], '°'),
            hint: 'Da γ = 90° ist, gilt α + β = 90°!',
            explain: `180° − 90° − ${alpha}° = ${beta}°.`,
            tag: 'Rechnen',
            archetype: 'thal-beta',
            difficulty: d,
            rng,
            answerSpec: {kind: 'number', value: beta, unit: '°'},
            preferInput: true,
          });
        },
      },
      pythagorasFactories()[0],
      pythagorasFactories()[1],
      kreisFactories(true)[0],
      dreieckFactories()[0],
    ];
  }
  if (mode === 'tangram') {
    return [
      {
        archetype: 'tan-pieces',
        build: (rng, d) => {
          const it = rng.pick([
            {q: 'Wie viele Teile hat ein klassisches Tangram-Quadrat?', r: '7 Teile', w: ['6 Teile', '8 Teile', '5 Teile'], v: 7},
            {q: 'Welchen Anteil am ganzen Tangram-Quadrat hat EIN großes Dreieck?', r: '¼ (25 %)', w: ['½ (50 %)', '⅛ (12,5 %)', '⅙'], v: null},
            {q: 'Welchen Anteil hat das kleine Tangram-Quadrat am großen Quadrat?', r: '⅛ (12,5 %)', w: ['¼ (25 %)', '¹⁄₁₆ (6,25 %)', '⅓'], v: null},
          ]);
          return buildRichQuestion({
            expression: 'Tangram-Quadrat',
            prompt: it.q,
            correctLabel: it.r,
            wrongLabels: it.w,
            hint: '2 große Dreiecke (je ¼) füllen schon das halbe Quadrat!',
            explain: `Lösung: ${it.r}.`,
            tag: 'Konzept',
            archetype: 'tan-pieces',
            difficulty: d,
            rng,
            forceChoice: it.v === null,
            answerSpec: it.v !== null ? {kind: 'number', value: it.v} : undefined,
          });
        },
      },
      {
        archetype: 'tan-area',
        build: (rng, d) => {
          const a = rng.pick([8, 12, 16, 20]);
          const bigTri = (a * a) / 4;
          return buildRichQuestion({
            expression: `Tangram · Seitenlänge a = ${a} cm`,
            prompt: 'Wie groß ist EIN großes Tangram-Dreieck (¼ des Quadrats)?',
            correctLabel: fmtUnit(bigTri, 'cm²'),
            wrongLabels: numericDistractors(bigTri, [a * a, (a * a) / 2, (a * a) / 8], 'cm²'),
            hint: 'Quadratfläche a² durch 4 teilen!',
            explain: `${a}² : 4 = ${a * a} : 4 = ${bigTri} cm².`,
            visual: {kind: 'rectangle', widthLabel: `${a} cm`, heightLabel: `${a} cm`},
            tag: 'Rechnen',
            archetype: 'tan-area',
            difficulty: d,
            rng,
            answerSpec: {kind: 'number', value: bigTri, unit: 'cm²'},
          });
        },
      },
      dreieckFactories()[0],
      parallelogrammFactories()[0],
      rechteckFactories()[0],
      lShapeFactories()[0],
    ];
  }
  if (mode === 'abbildung') {
    return [
      ...koordinateFactories().slice(1, 3),
      koordinateFactories()[5],
      {
        archetype: 'abb-sym',
        build: (rng, d) => {
          const it = rng.pick([
            {f: 'Quadrat', n: 4},
            {f: 'Rechteck (kein Quadrat)', n: 2},
            {f: 'Gleichseitiges Dreieck', n: 3},
            {f: 'Parallelogramm (allgemein)', n: 0},
          ]);
          return buildRichQuestion({
            expression: `Symmetrieachsen: ${it.f}`,
            prompt: `Wie viele Symmetrieachsen besitzt ein ${it.f}?`,
            correctLabel: `${it.n}`,
            wrongLabels: ['0', '1', '2', '3', '4'].filter((x) => x !== String(it.n)).slice(0, 3),
            hint: 'Überlege, entlang welcher Linien du die Figur deckungsgleich falten kannst.',
            explain: `${it.f} hat genau ${it.n} Symmetrieachse(n).`,
            tag: 'Konzept',
            archetype: 'abb-sym',
            difficulty: d,
            rng,
            answerSpec: {kind: 'number', value: it.n},
          });
        },
      },
      strahlenAehnlichFactories()[0],
      strahlenAehnlichFactories()[1],
    ];
  }
  if (mode === 'konstruktion') {
    return [
      {
        archetype: 'kon-kong',
        build: (rng, d) => {
          const it = rng.pick([
            {e: 'a = 5 cm, b = 6 cm, c = 7 cm', r: 'SSS (drei Seiten)', w: ['SWS', 'WSW', 'Nicht eindeutig']},
            {e: 'a = 6 cm, γ = 50°, b = 8 cm', r: 'SWS (eingeschlossener Winkel)', w: ['SSS', 'WSW', 'SSW']},
            {e: 'α = 40°, c = 7 cm, β = 65°', r: 'WSW (Seite und 2 anliegende Winkel)', w: ['SSS', 'SWS', 'Nicht eindeutig']},
            {e: 'α = 50°, β = 60°, γ = 70°', r: 'Nicht eindeutig (WWW – nur ähnlich!)', w: ['SSS', 'WSW', 'SWS']},
          ]);
          return buildRichQuestion({
            expression: it.e,
            prompt: 'Welcher Kongruenzsatz macht die Dreieckskonstruktion eindeutig?',
            correctLabel: it.r,
            wrongLabels: it.w,
            hint: 'Prüfe, ob die gegebenen Stücke Seiten (S) oder Winkel (W) sind und wo der Winkel liegt.',
            explain: `${it.e} → ${it.r}.`,
            tag: 'Konzept',
            archetype: 'kon-kong',
            difficulty: d,
            rng,
            forceChoice: true,
          });
        },
      },
      {
        archetype: 'kon-ineq',
        build: (rng, d) => {
          const ok = rng.chance(0.5);
          const [a, b, c] = ok ? [4, 5, 7] : [3, 4, 9];
          return buildRichQuestion({
            expression: `Seiten: ${a} cm, ${b} cm, ${c} cm`,
            prompt: 'Lässt sich daraus ein Dreieck konstruieren?',
            correctLabel: ok ? `Ja, denn ${a} + ${b} > ${c}` : `Nein, denn ${a} + ${b} < ${c} (Dreiecksungleichung verletzt)`,
            wrongLabels: ok
              ? ['Nein, nur gleichseitige gehen', 'Nein, weil 90° fehlt', 'Nur mit Zirkel nicht möglich']
              : ['Ja, immer aus drei Zahlen', 'Ja, es wird rechtwinklig', 'Nur als Quadrat'],
            hint: 'Dreiecksungleichung: Die zwei kürzeren Seiten müssen zusammen länger als die längste sein!',
            explain: `${a} + ${b} = ${a + b} ${ok ? '>' : '<'} ${c}.`,
            tag: 'Fehlersuche',
            archetype: 'kon-ineq',
            difficulty: d,
            rng,
            forceChoice: true,
          });
        },
      },
      dreieckFactories()[2],
      winkelFactories()[1],
      dreieckFactories()[5],
      dreieckFactories()[0],
    ];
  }
  // formeln
  return [
    {
      archetype: 'form-match',
      build: (rng, d) => {
        const it = rng.pick([
          {f: 'A = ((a + c) : 2) · h', r: 'Trapez', w: ['Dreieck', 'Parallelogramm', 'Raute']},
          {f: 'A = (e · f) : 2', r: 'Raute & Drachen', w: ['Trapez', 'Parallelogramm', 'Kreis']},
          {f: 'A = π · r²', r: 'Kreis', w: ['Kreisumfang', 'Trapez', 'Dreieck']},
          {f: 'A = (g · h) : 2', r: 'Dreieck', w: ['Parallelogramm', 'Rechteck', 'Raute']},
        ]);
        return buildRichQuestion({
          expression: it.f,
          prompt: 'Zu welcher Fläche gehört diese Formel?',
          correctLabel: it.r,
          wrongLabels: it.w,
          hint: 'Schau dir die Variablen (r, e/f, a+c, g·h/2) genau an.',
          explain: `${it.f} gehört zu: ${it.r}.`,
          tag: 'Konzept',
          archetype: 'form-match',
          difficulty: d,
          rng,
          forceChoice: true,
        });
      },
    },
    rechteckFactories()[2],
    dreieckFactories()[1],
    parallelogrammFactories()[0],
    trapezFactories()[0],
    kreisFactories(false)[0],
    rauteFactories()[0],
  ];
}

export function generateFlaecheRound(
  item: string,
  difficulty: TaskDifficulty,
  rng: SeededRng,
  count: number,
): MathQuestion[] {
  const low = item.toLocaleLowerCase('de');
  let factories: ArchetypeFactory[];
  if (low.includes('pythagoras')) factories = pythagorasFactories();
  else if (low.includes('katheten') || low.includes('höhensatz')) factories = euclidFactories();
  else if (low.includes('strahlen') || low.includes('ähnlich')) factories = strahlenAehnlichFactories();
  else if (low.includes('thales')) factories = conceptGeoFactories('thales');
  else if (low.includes('trigonometrie')) factories = trigFactories();
  else if (low.includes('dreieck')) factories = dreieckFactories();
  else if (low.includes('konstruktion')) factories = conceptGeoFactories('konstruktion');
  else if (low.includes('parallelogramm')) factories = parallelogrammFactories();
  else if (low.includes('trapez')) factories = trapezFactories();
  else if (low.includes('raute') || low.includes('drachen')) factories = rauteFactories();
  else if (low.includes('teilkreis')) factories = kreisFactories(true);
  else if (low.includes('kreis')) factories = kreisFactories(false);
  else if (low.includes('zusammengesetzt')) factories = lShapeFactories();
  else if (low.includes('winkel')) factories = winkelFactories();
  else if (low.includes('koordinaten')) factories = koordinateFactories();
  else if (low.includes('tangram')) factories = conceptGeoFactories('tangram');
  else if (low.includes('abbildung')) factories = conceptGeoFactories('abbildung');
  else if (low.includes('viereck')) factories = conceptGeoFactories('viereck');
  else if (low.includes('formeln')) factories = conceptGeoFactories('formeln');
  else if (low.includes('textaufgaben')) {
    factories = [
      rechteckFactories()[4],
      dreieckFactories()[3],
      pythagorasFactories()[2],
      parallelogrammFactories()[4],
      trapezFactories()[3],
      rauteFactories()[2],
      kreisFactories(false)[4],
      lShapeFactories()[1],
    ];
  } else if (low.includes('einfache')) {
    factories = [
      rechteckFactories()[0],
      rechteckFactories()[1],
      dreieckFactories()[0],
      parallelogrammFactories()[0],
      trapezFactories()[0],
      kreisFactories(false)[0],
      rauteFactories()[0],
    ];
  } else {
    // Umfang und Inhalt / Rechteck
    factories = rechteckFactories();
  }

  return assembleDiverseRound(factories, count, rng, difficulty);
}
