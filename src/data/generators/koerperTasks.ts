import type {MathQuestion, SolidKind, TaskDifficulty} from '../../types/math';
import {
  assembleDiverseRound,
  buildRichQuestion,
  fmtDe,
  fmtUnit,
  numericDistractors,
  type ArchetypeFactory,
  type SeededRng,
} from '../../utils/taskEngine';

const PYTH_TRIPLES: ReadonlyArray<readonly [number, number, number]> = [
  [3, 4, 5],
  [6, 8, 10],
  [5, 12, 13],
  [9, 12, 15],
  [8, 15, 17],
];

function rangeByDiff(
  diff: TaskDifficulty,
  rng: SeededRng,
  easy: [number, number],
  med: [number, number],
  hard: [number, number],
): number {
  const [lo, hi] = diff === 'leicht' ? easy : diff === 'mittel' ? med : hard;
  return rng.int(lo, hi);
}

function piLabel(coeff: number, unit: string): string {
  const c = fmtDe(coeff, 2);
  return unit ? `${c}π ${unit}` : `${c}π`;
}

function piDistractors(coeff: number, wrongs: readonly number[], unit: string): string[] {
  const seen = new Set<string>([piLabel(coeff, unit)]);
  const out: string[] = [];
  for (const w of wrongs) {
    if (!Number.isFinite(w) || w <= 0) continue;
    const lbl = piLabel(w, unit);
    if (!seen.has(lbl)) {
      seen.add(lbl);
      out.push(lbl);
    }
    if (out.length === 3) return out;
  }
  const step = Math.max(2, Math.round(coeff * 0.25));
  for (const off of [1, -1, 2, 3, -2, 4]) {
    const w = coeff + off * step;
    if (w <= 0) continue;
    const lbl = piLabel(w, unit);
    if (!seen.has(lbl)) {
      seen.add(lbl);
      out.push(lbl);
    }
    if (out.length === 3) break;
  }
  return out;
}

// 1. Bastelvorlage
function bastelvorlageFactories(): ArchetypeFactory[] {
  return [
    {
      archetype: 'net-surface',
      build: (rng, diff) => {
        const a = rangeByDiff(diff, rng, [2, 6], [4, 9], [6, 14]);
        const o = 6 * a * a;
        return buildRichQuestion({
          expression: `Würfelnetz · a = ${a} cm`,
          prompt: `Wie groß ist die gesamte Fläche dieses Würfelnetzes (Oberfläche O)?`,
          correctLabel: fmtUnit(o, 'cm²'),
          wrongLabels: numericDistractors(o, [a * a, 4 * a * a, a ** 3, 6 * a, 12 * a], 'cm²'),
          hint: 'Ein Würfelnetz besteht aus 6 gleich großen Quadraten (O = 6 · a²).',
          explain: `O = 6 · ${a}² = 6 · ${a * a} = ${o} cm².`,
          steps: [
            {label: 'Ein Quadrat', math: `a² = ${a}² = ${a * a} cm²`},
            {label: 'Gesamtnetz', math: `O = 6 · ${a * a} = ${o} cm²`},
          ],
          visual: {kind: 'solid3d', solid: 'cube', dimensions: {a, unit: 'cm'}, initialUnfold: 0.92, showDimensions: true},
          tag: 'Grafik',
          archetype: 'net-surface',
          difficulty: diff,
          rng,
          answerSpec: {kind: 'number', value: o, unit: 'cm²'},
        });
      },
    },
    {
      archetype: 'net-reverse-a',
      build: (rng, diff) => {
        const a = rangeByDiff(diff, rng, [2, 5], [4, 9], [7, 13]);
        const o = 6 * a * a;
        return buildRichQuestion({
          expression: `Würfelnetz · O = ${o} cm²`,
          prompt: `Für ein Würfelnetz werden genau ${o} cm² Karton gebraucht. Wie lang ist Kante a?`,
          correctLabel: fmtUnit(a, 'cm'),
          wrongLabels: numericDistractors(a, [a * a, Math.round(o / 12), a * 2], 'cm'),
          hint: 'Teile O zuerst durch 6 und ziehe dann die Quadratwurzel.',
          explain: `${o} : 6 = ${a * a} → a = √${a * a} = ${a} cm.`,
          steps: [
            {label: 'Durch 6 teilen', math: `a² = ${o} : 6 = ${a * a}`},
            {label: 'Wurzel', math: `a = √${a * a} = ${a} cm`},
          ],
          visual: {kind: 'solid3d', solid: 'cube', dimensions: {a, unit: 'cm', unknownDimension: 'a'}, initialUnfold: 0.85},
          tag: 'Umkehraufgabe',
          archetype: 'net-reverse-a',
          difficulty: diff,
          rng,
          answerSpec: {kind: 'number', value: a, unit: 'cm'},
          preferInput: true,
        });
      },
    },
    {
      archetype: 'net-alltag-open',
      build: (rng, diff) => {
        const a = rangeByDiff(diff, rng, [4, 8], [6, 12], [10, 16]);
        const extra = diff === 'leicht' ? 0 : diff === 'mittel' ? 12 : 25;
        const total = 5 * a * a + extra;
        return buildRichQuestion({
          expression: `Offene Box · a = ${a} cm`,
          story: `Jonas bastelt eine oben offene Würfel-Stiftebox (ohne Deckel) mit a = ${a} cm.${extra ? ` Für Klebelaschen rechnet er ${extra} cm² extra.` : ''}`,
          prompt: 'Wie viel cm² Tonkarton braucht er insgesamt?',
          correctLabel: fmtUnit(total, 'cm²'),
          wrongLabels: numericDistractors(total, [6 * a * a + extra, 4 * a * a + extra, 5 * a * a, a ** 3], 'cm²'),
          hint: 'Ohne Deckel hat die Box nur 5 Quadrate (Boden + 4 Wände).',
          explain: `5 · ${a}² = ${5 * a * a} cm²${extra ? ` + ${extra} cm² = ${total} cm²` : ''}.`,
          steps: [
            {label: '5 Quadrate', math: `5 · ${a * a} = ${5 * a * a} cm²`},
            ...(extra ? [{label: 'Klebelaschen', math: `${5 * a * a} + ${extra} = ${total} cm²`}] : []),
          ],
          visual: {kind: 'solid3d', solid: 'cube', dimensions: {a, unit: 'cm'}, initialUnfold: 0.72},
          tag: 'Alltag',
          archetype: 'net-alltag-open',
          difficulty: diff,
          rng,
          answerSpec: {kind: 'number', value: total, unit: 'cm²'},
        });
      },
    },
    {
      archetype: 'net-perimeter',
      build: (rng, diff) => {
        const a = rangeByDiff(diff, rng, [2, 5], [3, 8], [5, 12]);
        const cut = 14 * a;
        return buildRichQuestion({
          expression: `Schnittlinie · a = ${a} cm`,
          prompt: `Wie lang ist der äußere Rand (Schnittlinie) eines Würfelnetzes mit a = ${a} cm?`,
          correctLabel: fmtUnit(cut, 'cm'),
          wrongLabels: numericDistractors(cut, [12 * a, 16 * a, 24 * a, 10 * a], 'cm'),
          hint: '6 Quadrate haben 24 Kanten minus 5 innere Faltkanten (5·2 = 10) = 14 Außenkanten.',
          explain: `14 · ${a} cm = ${cut} cm.`,
          steps: [{label: 'Außenkanten', math: `14 · ${a} = ${cut} cm`}],
          visual: {kind: 'solid3d', solid: 'cube', dimensions: {a, unit: 'cm'}, initialUnfold: 1},
          tag: 'Rechnen',
          archetype: 'net-perimeter',
          difficulty: diff,
          rng,
          answerSpec: {kind: 'number', value: cut, unit: 'cm'},
        });
      },
    },
    {
      archetype: 'net-identify',
      build: (rng, diff) => {
        const v = rng.pick([
          {solid: 'cylinder' as SolidKind, desc: '1 Rechteck und 2 Kreise', ans: 'Zylinder', w: ['Kegel', 'Dreiecksprisma', 'Kugel'], dims: {r: 3, h: 6}},
          {solid: 'squarePyramid' as SolidKind, desc: '1 Quadrat und 4 Dreiecke', ans: 'Quadratische Pyramide', w: ['Tetraeder', 'Dreiecksprisma', 'Quader'], dims: {a: 5, h: 6}},
          {solid: 'triangularPrism' as SolidKind, desc: '2 Dreiecke und 3 Rechtecke', ans: 'Dreiecksprisma', w: ['Pyramide', 'Tetraeder', 'Kegel'], dims: {a: 4, h: 6}},
          {solid: 'cone' as SolidKind, desc: '1 Kreis und 1 Kreissektor', ans: 'Kegel', w: ['Zylinder', 'Kugel', 'Pyramide'], dims: {r: 3, h: 6}},
        ]);
        return buildRichQuestion({
          expression: v.desc,
          prompt: `Welcher Körper entsteht beim Zusammenklappen von ${v.desc}?`,
          correctLabel: v.ans,
          wrongLabels: v.w,
          hint: 'Klappe das 3D-Netz zu und prüfe Grund- und Seitenflächen.',
          explain: `${v.desc} bilden das Netz: ${v.ans}.`,
          visual: {kind: 'solid3d', solid: v.solid, dimensions: {...v.dims, unit: 'cm'}, initialUnfold: 0.9, showDimensions: false, hideFaceTotal: true},
          tag: 'Konzept',
          archetype: 'net-identify',
          difficulty: diff,
          rng,
          forceChoice: true,
        });
      },
    },
    {
      archetype: 'net-error',
      build: (rng, diff) => {
        const a = rangeByDiff(diff, rng, [3, 6], [4, 8], [6, 11]);
        return buildRichQuestion({
          expression: `Tom: O = 6 · ${a} = ${6 * a} cm²`,
          story: `Tom soll die Oberfläche eines Würfels (a = ${a} cm) berechnen.`,
          prompt: 'Wo steckt Toms Fehler?',
          correctLabel: `Er hat a statt a² genommen (richtig: ${6 * a * a} cm²)`,
          wrongLabels: [`Ein Würfel hat 8 Flächen (${8 * a} cm²)`, 'Er hätte durch 6 teilen müssen', 'Die Rechnung ist richtig'],
          hint: 'Ein Quadrat hat die Fläche a · a = a².',
          explain: `O = 6 · ${a}² = ${6 * a * a} cm².`,
          visual: {kind: 'solid3d', solid: 'cube', dimensions: {a, unit: 'cm'}, initialUnfold: 0.8},
          tag: 'Fehlersuche',
          archetype: 'net-error',
          difficulty: diff,
          rng,
          forceChoice: true,
        });
      },
    },
    {
      archetype: 'net-scale',
      build: (rng, diff) => {
        const k = diff === 'schwer' ? 3 : 2;
        return buildRichQuestion({
          expression: `Kante a → ${k} · a`,
          prompt: `Jede Kante eines Würfelnetzes wird ${k}-mal so lang. Wie stark wächst die Papierfläche?`,
          correctLabel: `Auf das ${k * k}-Fache`,
          wrongLabels: [`Auf das ${k}-Fache`, `Auf das ${k ** 3}-Fache`, `Auf das ${6 * k}-Fache`],
          hint: 'Länge UND Breite jedes Quadrats vervielfachen sich.',
          explain: `(${k}a)² = ${k * k}a² → ${k * k}-mal so große Fläche.`,
          visual: {kind: 'solid3d', solid: 'cube', dimensions: {a: 3, unit: 'cm'}, initialUnfold: 0.7},
          tag: 'Vergleich',
          archetype: 'net-scale',
          difficulty: diff,
          rng,
          forceChoice: true,
        });
      },
    },
  ];
}

// 2. Karel 3D
function karel3dFactories(): ArchetypeFactory[] {
  return [
    {
      archetype: 'karel-vol',
      build: (rng, diff) => {
        const a = rangeByDiff(diff, rng, [2, 4], [3, 6], [5, 9]);
        const v = a ** 3;
        return buildRichQuestion({
          expression: `Würfel · a = ${a} E`,
          prompt: `Aus wie vielen Einheitswürfeln (1×1×1) besteht dieser ${a}×${a}×${a}-Würfel?`,
          correctLabel: fmtUnit(v, 'Würfel'),
          wrongLabels: numericDistractors(v, [a * a, 6 * a * a, a * 3, 12 * a], 'Würfel'),
          hint: 'Schicht (a · a) mal Anzahl der Schichten (a).',
          explain: `${a} · ${a} · ${a} = ${v} Einheitswürfel.`,
          steps: [
            {label: 'Bodenschicht', math: `${a} · ${a} = ${a * a}`},
            {label: 'Alle Schichten', math: `${a * a} · ${a} = ${v} Würfel`},
          ],
          visual: {kind: 'solid3d', solid: 'cube', dimensions: {a, unit: 'E'}, unitGrid: Math.min(a, 6)},
          tag: 'Grafik',
          archetype: 'karel-vol',
          difficulty: diff,
          rng,
          answerSpec: {kind: 'number', value: v, unit: 'Würfel'},
        });
      },
    },
    {
      archetype: 'karel-layer',
      build: (rng, diff) => {
        const a = rangeByDiff(diff, rng, [2, 5], [3, 7], [5, 10]);
        const layers = rng.int(2, Math.max(2, a - 1));
        const used = a * a * layers;
        return buildRichQuestion({
          expression: `${a}×${a}-Basis · ${layers} Schichten`,
          story: `Karel stapelt ${layers} volle Schichten auf eine ${a}×${a}-Grundfläche.`,
          prompt: 'Wie viele Einheitswürfel liegen dort?',
          correctLabel: `${used} Würfel`,
          wrongLabels: numericDistractors(used, [a ** 3, a * layers, a * a + layers], 'Würfel'),
          hint: 'Eine Schicht hat a² Würfel.',
          explain: `${a * a} · ${layers} = ${used} Würfel.`,
          visual: {kind: 'solid3d', solid: 'cuboid', dimensions: {a, b: a, h: layers, unit: 'E'}},
          tag: 'Alltag',
          archetype: 'karel-layer',
          difficulty: diff,
          rng,
          answerSpec: {kind: 'number', value: used, unit: 'Würfel'},
        });
      },
    },
    {
      archetype: 'karel-missing',
      build: (rng, diff) => {
        const a = rangeByDiff(diff, rng, [2, 3], [3, 4], [4, 5]);
        const full = a ** 3;
        const already = rng.int(Math.floor(full * 0.3), full - 3);
        const miss = full - already;
        return buildRichQuestion({
          expression: `Ziel: ${a}³ · vorhanden: ${already}`,
          story: `Für einen vollen ${a}×${a}×${a}-Würfel hat Karel schon ${already} kleine Würfel.`,
          prompt: 'Wie viele Würfel fehlen noch?',
          correctLabel: `${miss} Würfel`,
          wrongLabels: numericDistractors(miss, [full, full + already, miss + a], 'Würfel'),
          hint: 'Ziehe die vorhandenen Würfel von a³ ab.',
          explain: `${a}³ − ${already} = ${full} − ${already} = ${miss} Würfel.`,
          visual: {kind: 'solid3d', solid: 'cube', dimensions: {a, unit: 'E'}, unitGrid: a},
          tag: 'Alltag',
          archetype: 'karel-missing',
          difficulty: diff,
          rng,
          answerSpec: {kind: 'number', value: miss, unit: 'Würfel'},
          preferInput: true,
        });
      },
    },
    {
      archetype: 'karel-reverse-a',
      build: (rng, diff) => {
        const a = rangeByDiff(diff, rng, [2, 4], [3, 6], [5, 10]);
        const v = a ** 3;
        return buildRichQuestion({
          expression: `V = ${v} Würfel`,
          prompt: `Aus genau ${v} Einheitswürfeln wird ein großer Würfel gebaut. Wie lang ist Kante a?`,
          correctLabel: `${a} E`,
          wrongLabels: numericDistractors(a, [Math.round(v / 3), Math.round(Math.sqrt(v)), a * 2], 'E'),
          hint: 'Welche Zahl dreimal mit sich selbst multipliziert ergibt V?',
          explain: `${a} · ${a} · ${a} = ${v} → a = ${a}.`,
          visual: {kind: 'solid3d', solid: 'cube', dimensions: {a: Math.min(a, 5), unit: 'E', unknownDimension: 'a'}, unitGrid: Math.min(a, 5)},
          tag: 'Umkehraufgabe',
          archetype: 'karel-reverse-a',
          difficulty: diff,
          rng,
          answerSpec: {kind: 'number', value: a, unit: 'E'},
          preferInput: true,
        });
      },
    },
    {
      archetype: 'karel-scale',
      build: (rng, diff) => {
        const k = diff === 'schwer' ? 3 : 2;
        return buildRichQuestion({
          expression: `Kante × ${k}`,
          prompt: `Karel baut einen Würfel mit ${k}-mal so langer Kante. Wie viel mal mehr Einheitswürfel braucht er?`,
          correctLabel: `${k ** 3}-mal so viele`,
          wrongLabels: [`${k}-mal so viele`, `${k * k}-mal so viele`, `${6 * k}-mal so viele`],
          hint: 'Breite, Tiefe UND Höhe werden vervielfacht!',
          explain: `${k}³ = ${k ** 3}-mal so viele Würfel.`,
          visual: {kind: 'solid3d', solid: 'cube', dimensions: {a: 2, unit: 'E'}, unitGrid: 2},
          tag: 'Vergleich',
          archetype: 'karel-scale',
          difficulty: diff,
          rng,
          forceChoice: true,
        });
      },
    },
    {
      archetype: 'karel-painted',
      build: (rng, diff) => {
        const n = diff === 'leicht' ? 3 : diff === 'mittel' ? 4 : 5;
        const inner = (n - 2) ** 3;
        return buildRichQuestion({
          expression: `${n}×${n}×${n}-Würfel außen bemalt`,
          story: `Ein ${n}×${n}×${n}-Würfel wird außen komplett bemalt und danach zerlegt.`,
          prompt: diff === 'leicht' ? 'Wie viele Würfel haben genau 3 bemalte Seiten?' : 'Wie viele innere Würfel bleiben komplett unbemalt?',
          correctLabel: diff === 'leicht' ? '8 Würfel' : `${inner} Würfel`,
          wrongLabels: diff === 'leicht' ? ['6 Würfel', '12 Würfel', '1 Würfel'] : numericDistractors(inner, [(n - 1) ** 3, (n - 2) ** 2, 8], 'Würfel'),
          hint: diff === 'leicht' ? 'Nur die Eckwürfel zeigen 3 Seiten!' : 'Innen liegt ein (a − 2)³-Kern.',
          explain: diff === 'leicht' ? 'Jeder Würfel hat 8 Ecken.' : `(${n} − 2)³ = ${inner} unbemalte Würfel.`,
          visual: {kind: 'solid3d', solid: 'cube', dimensions: {a: n, unit: 'E'}, unitGrid: n, initialXray: diff !== 'leicht'},
          tag: 'Konzept',
          archetype: 'karel-painted',
          difficulty: diff,
          rng,
          answerSpec: {kind: 'number', value: diff === 'leicht' ? 8 : inner, unit: 'Würfel'},
        });
      },
    },
    {
      archetype: 'karel-units',
      build: (rng, diff) => {
        const dm = rangeByDiff(diff, rng, [1, 3], [2, 5], [2, 9]);
        const cm3 = dm * 1000;
        return buildRichQuestion({
          expression: `${dm} dm³ = ? cm³`,
          prompt: `Wie viele 1-cm³-Würfel passen in ${dm} dm³ (${dm} Liter)?`,
          correctLabel: `${cm3} cm³`,
          wrongLabels: [`${dm * 10} cm³`, `${dm * 100} cm³`, `${dm * 10000} cm³`],
          hint: 'Bei Volumen ist die Umrechnungszahl 1000 (10³).',
          explain: `${dm} · 1000 = ${cm3} cm³.`,
          visual: {kind: 'solid3d', solid: 'cube', dimensions: {a: 3, unit: 'dm'}, unitGrid: 3},
          tag: 'Einheiten',
          archetype: 'karel-units',
          difficulty: diff,
          rng,
          answerSpec: {kind: 'number', value: cm3, unit: 'cm³'},
        });
      },
    },
  ];
}

// 3. Körper erkennen
interface SolidMetaInfo {
  solid: SolidKind;
  name: string;
  faces: number;
  edges: number;
  vertices: number;
  base: string;
  alltag: string;
  poly: boolean;
  dims: {a?: number; b?: number; h?: number; r?: number};
}

const SOLID_INFOS: readonly SolidMetaInfo[] = [
  {solid: 'cube', name: 'Würfel', faces: 6, edges: 12, vertices: 8, base: 'Quadrat', alltag: 'Spielwürfel', poly: true, dims: {a: 4}},
  {solid: 'cuboid', name: 'Quader', faces: 6, edges: 12, vertices: 8, base: 'Rechteck', alltag: 'Schuhkarton', poly: true, dims: {a: 5, b: 3, h: 4}},
  {solid: 'triangularPrism', name: 'Dreiecksprisma', faces: 5, edges: 9, vertices: 6, base: 'Dreieck', alltag: 'Toblerone-Schachtel', poly: true, dims: {a: 4, h: 6}},
  {solid: 'pentagonalPrism', name: 'Fünfecksprisma', faces: 7, edges: 15, vertices: 10, base: 'Fünfeck', alltag: 'Fünfeckige Box', poly: true, dims: {a: 3, h: 5}},
  {solid: 'hexagonalPrism', name: 'Sechsecksprisma', faces: 8, edges: 18, vertices: 12, base: 'Sechseck', alltag: 'Sechskant-Bleistift', poly: true, dims: {a: 3, h: 5}},
  {solid: 'tetrahedron', name: 'Tetraeder', faces: 4, edges: 6, vertices: 4, base: 'Dreieck', alltag: '4-seitiger Würfel', poly: true, dims: {a: 5}},
  {solid: 'squarePyramid', name: 'Quadratische Pyramide', faces: 5, edges: 8, vertices: 5, base: 'Quadrat', alltag: 'Pyramide von Gizeh', poly: true, dims: {a: 5, h: 6}},
  {solid: 'cylinder', name: 'Zylinder', faces: 3, edges: 2, vertices: 0, base: 'Kreis', alltag: 'Getränkedose', poly: false, dims: {r: 3, h: 6}},
  {solid: 'cone', name: 'Kegel', faces: 2, edges: 1, vertices: 1, base: 'Kreis', alltag: 'Eistüte', poly: false, dims: {r: 3, h: 6}},
  {solid: 'sphere', name: 'Kugel', faces: 1, edges: 0, vertices: 0, base: 'Keine ebene Fläche', alltag: 'Fußball', poly: false, dims: {r: 4}},
];

function koerperErkennenFactories(): ArchetypeFactory[] {
  const poly = SOLID_INFOS.filter((s) => s.poly);
  return [
    {
      archetype: 'rec-faces',
      build: (rng, diff) => {
        const s = rng.pick(diff === 'leicht' ? SOLID_INFOS.slice(0, 5) : SOLID_INFOS);
        return buildRichQuestion({
          expression: `${s.name} · Flächen zählen`,
          prompt: 'Wie viele Flächen (F) hat dieser Körper? Klicke sie im 3D-Modell zum Zählen an!',
          correctLabel: `${s.faces} Flächen`,
          wrongLabels: numericDistractors(s.faces, [s.faces + 1, s.faces - 1, s.faces + 2, s.vertices], 'Flächen'),
          hint: 'Drehe das Modell rundherum – Boden und Rückseite nicht vergessen.',
          explain: `Ein ${s.name} hat genau ${s.faces} Flächen.`,
          visual: {kind: 'solid3d', solid: s.solid, dimensions: {...s.dims, unit: 'cm'}, showDimensions: false, hideFaceTotal: true},
          tag: 'Grafik',
          archetype: 'rec-faces',
          difficulty: diff,
          rng,
          answerSpec: {kind: 'number', value: s.faces, unit: 'Flächen'},
        });
      },
    },
    {
      archetype: 'rec-edges',
      build: (rng, diff) => {
        const s = rng.pick(poly);
        return buildRichQuestion({
          expression: `${s.name} · Kanten`,
          prompt: `Wie viele Kanten (K) besitzt ein ${s.name}?`,
          correctLabel: `${s.edges} Kanten`,
          wrongLabels: numericDistractors(s.edges, [s.faces, s.vertices, s.edges + 2, s.edges - 2], 'Kanten'),
          hint: 'Schalte den Röntgen-Modus ein, um auch verdeckte Kanten zu sehen.',
          explain: `Ein ${s.name} hat ${s.edges} Kanten.`,
          visual: {kind: 'solid3d', solid: s.solid, dimensions: {...s.dims, unit: 'cm'}, initialXray: diff === 'leicht', showDimensions: false, hideFaceTotal: true},
          tag: 'Grafik',
          archetype: 'rec-edges',
          difficulty: diff,
          rng,
          answerSpec: {kind: 'number', value: s.edges, unit: 'Kanten'},
        });
      },
    },
    {
      archetype: 'rec-name',
      build: (rng, diff) => {
        const s = rng.pick(SOLID_INFOS);
        const others = rng.shuffle(SOLID_INFOS.filter((x) => x.name !== s.name)).slice(0, 3).map((x) => x.name);
        return buildRichQuestion({
          expression: 'Körper erkennen',
          prompt: 'Wie heißt der abgebildete Körper?',
          correctLabel: s.name,
          wrongLabels: others,
          hint: `Achte auf die Grundfläche (${s.base}) und ob es eine Spitze gibt.`,
          explain: `Das ist: ${s.name} (F=${s.faces}, K=${s.edges}, E=${s.vertices}).`,
          visual: {kind: 'solid3d', solid: s.solid, dimensions: {...s.dims, unit: 'cm'}, showDimensions: false, hideFaceTotal: true},
          tag: 'Konzept',
          archetype: 'rec-name',
          difficulty: diff,
          rng,
          forceChoice: true,
        });
      },
    },
    {
      archetype: 'rec-euler',
      build: (rng, diff) => {
        const s = rng.pick(poly);
        return buildRichQuestion({
          expression: `E = ${s.vertices}, F = ${s.faces} → K = ?`,
          prompt: `Berechne die Kantenzahl K mit dem Eulerschen Polyedersatz (E − K + F = 2).`,
          correctLabel: `${s.edges} Kanten`,
          wrongLabels: numericDistractors(s.edges, [s.vertices + s.faces, s.vertices + s.faces + 2, s.edges + 1], 'Kanten'),
          hint: 'Umstellen: K = E + F − 2.',
          explain: `K = ${s.vertices} + ${s.faces} − 2 = ${s.edges} (${s.name}).`,
          steps: [{label: 'Euler-Satz', math: `K = ${s.vertices} + ${s.faces} − 2 = ${s.edges}`}],
          visual: {kind: 'solid3d', solid: s.solid, dimensions: {...s.dims, unit: 'cm'}, initialXray: true, showDimensions: false, hideFaceTotal: true},
          tag: 'Umkehraufgabe',
          archetype: 'rec-euler',
          difficulty: diff,
          rng,
          answerSpec: {kind: 'number', value: s.edges, unit: 'Kanten'},
        });
      },
    },
    {
      archetype: 'rec-alltag',
      build: (rng, diff) => {
        const s = rng.pick(SOLID_INFOS);
        const others = rng.shuffle(SOLID_INFOS.filter((x) => x.name !== s.name)).slice(0, 3).map((x) => x.name);
        return buildRichQuestion({
          expression: `Alltag: ${s.alltag}`,
          prompt: `Welcher Körper passt zu „${s.alltag}“?`,
          correctLabel: s.name,
          wrongLabels: others,
          hint: 'Vergleiche Form der Grundfläche und Seitenflächen.',
          explain: `${s.alltag} entspricht: ${s.name}.`,
          tag: 'Alltag',
          archetype: 'rec-alltag',
          difficulty: diff,
          rng,
          forceChoice: true,
        });
      },
    },
    {
      archetype: 'rec-riddle',
      build: (rng, diff) => {
        const s = rng.pick(SOLID_INFOS.filter((x) => x.solid !== 'cuboid'));
        const others = rng.shuffle(SOLID_INFOS.filter((x) => x.name !== s.name && !(s.solid === 'cube' && x.solid === 'cuboid'))).slice(0, 3).map((x) => x.name);
        return buildRichQuestion({
          expression: `F = ${s.faces} · K = ${s.edges} · E = ${s.vertices}`,
          prompt: `Steckbrief: „${s.faces} Fläche(n), ${s.edges} Kante(n), ${s.vertices} Ecke(n), Grundfläche: ${s.base}.“ Welcher Körper ist es?`,
          correctLabel: s.name,
          wrongLabels: others,
          hint: 'Prüfe Ecken- und Flächenzahl.',
          explain: `Das beschreibt genau: ${s.name}.`,
          tag: 'Vergleich',
          archetype: 'rec-riddle',
          difficulty: diff,
          rng,
          forceChoice: true,
        });
      },
    },
    {
      archetype: 'rec-error',
      build: (rng, diff) => {
        const st = rng.pick([
          {c: '„Ein Zylinder hat 0 Kanten.“', r: 'Falsch – er hat 2 gekrümmte Kreiskanten.', w: ['Richtig – runde Körper haben keine Kanten.', 'Falsch – er hat 4 Kanten.', 'Falsch – er hat 1 Kante.']},
          {c: '„Jeder Quader ist auch ein Würfel.“', r: 'Falsch – nur jeder Würfel ist ein besonderer Quader.', w: ['Richtig – beide haben 6 Flächen.', 'Falsch – beide sind völlig verschieden.', 'Richtig – wegen der 90°-Winkel.']},
          {c: '„Ein Dreiecksprisma hat eine Spitze.“', r: 'Falsch – ein Prisma hat eine zweite Dreiecks-Deckfläche.', w: ['Richtig – wegen der dreieckigen Basis.', 'Richtig – es hat 4 Ecken.', 'Falsch – es hat eine Kreisfläche.']},
        ]);
        return buildRichQuestion({
          expression: st.c,
          prompt: 'Prüfe diese Aussage!',
          correctLabel: st.r,
          wrongLabels: st.w,
          hint: 'Überlege genau, welche Flächen und Kanten der Körper hat.',
          explain: st.r,
          tag: 'Fehlersuche',
          archetype: 'rec-error',
          difficulty: diff,
          rng,
          forceChoice: true,
        });
      },
    },
  ];
}

// 4. Quader
function quaderFactories(): ArchetypeFactory[] {
  return [
    {
      archetype: 'quader-vol',
      build: (rng, diff) => {
        const a = rangeByDiff(diff, rng, [2, 6], [4, 10], [6, 15]);
        const b = rangeByDiff(diff, rng, [2, 5], [3, 8], [4, 12]);
        const h = rangeByDiff(diff, rng, [2, 5], [3, 9], [5, 14]);
        const v = a * b * h;
        return buildRichQuestion({
          expression: `a = ${a} cm · b = ${b} cm · h = ${h} cm`,
          prompt: 'Berechne das Volumen V des Quaders.',
          correctLabel: fmtUnit(v, 'cm³'),
          wrongLabels: numericDistractors(v, [2 * (a * b + a * h + b * h), a * b + h, 4 * (a + b + h), Math.round(v / 2)], 'cm³'),
          hint: 'V = a · b · h.',
          explain: `V = ${a} · ${b} · ${h} = ${v} cm³.`,
          steps: [{label: 'Formel', math: `V = ${a} · ${b} · ${h} = ${v} cm³`}],
          visual: {kind: 'solid3d', solid: 'cuboid', dimensions: {a, b, h, unit: 'cm'}},
          tag: 'Rechnen',
          archetype: 'quader-vol',
          difficulty: diff,
          rng,
          answerSpec: {kind: 'number', value: v, unit: 'cm³'},
        });
      },
    },
    {
      archetype: 'quader-surf',
      build: (rng, diff) => {
        const a = rangeByDiff(diff, rng, [2, 5], [3, 8], [5, 12]);
        const b = rangeByDiff(diff, rng, [2, 4], [3, 7], [4, 10]);
        const h = rangeByDiff(diff, rng, [2, 5], [2, 8], [3, 11]);
        const half = a * b + a * h + b * h;
        const o = 2 * half;
        return buildRichQuestion({
          expression: `a = ${a} cm · b = ${b} cm · h = ${h} cm`,
          prompt: 'Berechne den Oberflächeninhalt O des Quaders.',
          correctLabel: fmtUnit(o, 'cm²'),
          wrongLabels: numericDistractors(o, [half, a * b * h, 2 * (a * h + b * h), 4 * (a + b + h)], 'cm²'),
          hint: 'O = 2 · (ab + ah + bh).',
          explain: `O = 2 · (${a * b} + ${a * h} + ${b * h}) = ${o} cm².`,
          steps: [
            {label: '3 Paare', math: `ab=${a * b}, ah=${a * h}, bh=${b * h}`},
            {label: 'Verdoppeln', math: `O = 2 · ${half} = ${o} cm²`},
          ],
          visual: {kind: 'solid3d', solid: 'cuboid', dimensions: {a, b, h, unit: 'cm'}, initialUnfold: 0.45},
          tag: 'Grafik',
          archetype: 'quader-surf',
          difficulty: diff,
          rng,
          answerSpec: {kind: 'number', value: o, unit: 'cm²'},
        });
      },
    },
    {
      archetype: 'quader-aquarium',
      build: (rng, diff) => {
        const a = rangeByDiff(diff, rng, [4, 6], [5, 10], [6, 12]);
        const b = rangeByDiff(diff, rng, [2, 4], [3, 5], [4, 6]);
        const h = rangeByDiff(diff, rng, [3, 5], [4, 6], [4, 8]);
        const liters = a * b * h;
        const useCm = diff === 'schwer';
        return buildRichQuestion({
          expression: useCm ? `${a * 10} × ${b * 10} × ${h * 10} cm` : `${a} × ${b} × ${h} dm`,
          story: useCm
            ? `Ein Aquarium ist ${a * 10} cm lang, ${b * 10} cm breit und ${h * 10} cm hoch gefüllt.`
            : `Ein Aquarium ist ${a} dm lang, ${b} dm breit und ${h} dm hoch gefüllt.`,
          prompt: 'Wie viele Liter Wasser passen hinein? (1 dm³ = 1 l)',
          correctLabel: fmtUnit(liters, 'l'),
          wrongLabels: numericDistractors(liters, [liters * 10, Math.round(liters / 2), 2 * (a * b + a * h + b * h)], 'l'),
          hint: useCm ? 'Rechne erst in dm um (÷ 10), dann a · b · h.' : '1 dm³ = 1 Liter.',
          explain: `${a} · ${b} · ${h} = ${liters} dm³ = ${liters} Liter.`,
          steps: [{label: 'In Liter', math: `V = ${a} · ${b} · ${h} = ${liters} dm³ = ${liters} l`}],
          visual: {kind: 'solid3d', solid: 'cuboid', dimensions: {a, b, h, unit: 'dm'}},
          tag: 'Alltag',
          archetype: 'quader-aquarium',
          difficulty: diff,
          rng,
          answerSpec: {kind: 'number', value: liters, unit: 'l'},
          preferInput: true,
        });
      },
    },
    {
      archetype: 'quader-rev-h',
      build: (rng, diff) => {
        const a = rangeByDiff(diff, rng, [3, 6], [4, 9], [5, 12]);
        const b = rangeByDiff(diff, rng, [2, 5], [3, 8], [4, 10]);
        const h = rangeByDiff(diff, rng, [2, 6], [4, 11], [6, 15]);
        const v = a * b * h;
        return buildRichQuestion({
          expression: `V = ${v} cm³ · a = ${a} cm · b = ${b} cm`,
          prompt: `Ein Quader hat V = ${v} cm³. Wie hoch ist er (h = ?)?`,
          correctLabel: fmtUnit(h, 'cm'),
          wrongLabels: numericDistractors(h, [Math.round(v / (a + b)), Math.round(v / a), a * b], 'cm'),
          hint: 'Teile V durch die Grundfläche G = a · b.',
          explain: `h = ${v} : (${a} · ${b}) = ${v} : ${a * b} = ${h} cm.`,
          steps: [
            {label: 'Grundfläche', math: `G = ${a} · ${b} = ${a * b} cm²`},
            {label: 'Höhe', math: `h = ${v} : ${a * b} = ${h} cm`},
          ],
          visual: {kind: 'solid3d', solid: 'cuboid', dimensions: {a, b, h, unit: 'cm', unknownDimension: 'h'}},
          tag: 'Umkehraufgabe',
          archetype: 'quader-rev-h',
          difficulty: diff,
          rng,
          answerSpec: {kind: 'number', value: h, unit: 'cm'},
          preferInput: true,
        });
      },
    },
    {
      archetype: 'quader-wire',
      build: (rng, diff) => {
        const a = rangeByDiff(diff, rng, [3, 7], [5, 11], [7, 15]);
        const b = rangeByDiff(diff, rng, [2, 5], [3, 8], [5, 11]);
        const h = rangeByDiff(diff, rng, [2, 6], [4, 9], [6, 12]);
        const k = 4 * (a + b + h);
        return buildRichQuestion({
          expression: `Drahtmodell · ${a}, ${b}, ${h} cm`,
          story: `Für alle 12 Kanten eines Quaders (${a} × ${b} × ${h} cm) wird Draht zugeschnitten.`,
          prompt: 'Wie lang ist der gesamte Draht?',
          correctLabel: fmtUnit(k, 'cm'),
          wrongLabels: numericDistractors(k, [a + b + h, 2 * (a + b + h), 3 * (a + b + h)], 'cm'),
          hint: 'Jede Kantenlänge kommt genau 4-mal vor: K = 4 · (a + b + h).',
          explain: `4 · (${a} + ${b} + ${h}) = ${k} cm.`,
          visual: {kind: 'solid3d', solid: 'cuboid', dimensions: {a, b, h, unit: 'cm'}, initialXray: true},
          tag: 'Alltag',
          archetype: 'quader-wire',
          difficulty: diff,
          rng,
          answerSpec: {kind: 'number', value: k, unit: 'cm'},
        });
      },
    },
    {
      archetype: 'quader-error',
      build: (rng, diff) => {
        const a = rng.int(3, 7), b = rng.int(2, 5), h = rng.int(3, 6);
        const half = a * b + a * h + b * h;
        return buildRichQuestion({
          expression: `Nico: O = ${a * b} + ${a * h} + ${b * h} = ${half} cm²`,
          story: `Nico berechnet die Oberfläche eines Quaders (${a}×${b}×${h} cm).`,
          prompt: 'Was hat Nico vergessen?',
          correctLabel: `Jede Fläche kommt 2× vor (richtig: ${2 * half} cm²)`,
          wrongLabels: ['Er hätte multiplizieren müssen', 'Er muss durch 3 teilen', 'Alles ist richtig'],
          hint: 'Ein Quader hat 6 Flächen, nicht nur 3.',
          explain: `O = 2 · ${half} = ${2 * half} cm².`,
          visual: {kind: 'solid3d', solid: 'cuboid', dimensions: {a, b, h, unit: 'cm'}},
          tag: 'Fehlersuche',
          archetype: 'quader-error',
          difficulty: diff,
          rng,
          forceChoice: true,
        });
      },
    },
    {
      archetype: 'quader-units',
      build: (rng, diff) => {
        const aDm = rng.int(2, 5), bCm = rng.int(2, 5) * 10, hCm = rng.int(1, 4) * 10;
        const v = aDm * (bCm / 10) * (hCm / 10);
        return buildRichQuestion({
          expression: `a = ${aDm} dm · b = ${bCm} cm · h = ${hCm} cm`,
          prompt: 'Verschiedene Einheiten! Berechne das Volumen in dm³.',
          correctLabel: fmtUnit(v, 'dm³'),
          wrongLabels: numericDistractors(v, [aDm * bCm * hCm, v * 10, v * 100], 'dm³'),
          hint: 'Wandle zuerst cm in dm um (10 cm = 1 dm).',
          explain: `${aDm} · ${bCm / 10} · ${hCm / 10} = ${v} dm³.`,
          visual: {kind: 'solid3d', solid: 'cuboid', dimensions: {a: aDm, b: bCm / 10, h: hCm / 10, unit: 'dm'}},
          tag: 'Einheiten',
          archetype: 'quader-units',
          difficulty: diff,
          rng,
          answerSpec: {kind: 'number', value: v, unit: 'dm³'},
        });
      },
    },
  ];
}

// 5. Prisma
function prismaFactories(): ArchetypeFactory[] {
  return [
    {
      archetype: 'prisma-vol',
      build: (rng, diff) => {
        const g = rangeByDiff(diff, rng, [8, 18], [14, 32], [22, 48]);
        const h = rangeByDiff(diff, rng, [3, 7], [4, 11], [6, 15]);
        const v = g * h;
        const solid: SolidKind = rng.pick(['triangularPrism', 'pentagonalPrism', 'hexagonalPrism']);
        return buildRichQuestion({
          expression: `G = ${g} cm² · h = ${h} cm`,
          prompt: 'Berechne das Volumen V des geraden Prismas.',
          correctLabel: fmtUnit(v, 'cm³'),
          wrongLabels: numericDistractors(v, [Math.round(v / 3), Math.round(v / 2), 2 * g + h], 'cm³'),
          hint: 'V = G · h.',
          explain: `V = ${g} · ${h} = ${v} cm³.`,
          visual: {kind: 'solid3d', solid, dimensions: {a: 4, h: Math.min(h, 9), unit: 'cm', baseAreaLabel: `G = ${g} cm²`}},
          tag: 'Rechnen',
          archetype: 'prisma-vol',
          difficulty: diff,
          rng,
          answerSpec: {kind: 'number', value: v, unit: 'cm³'},
        });
      },
    },
    {
      archetype: 'prisma-tri',
      build: (rng, diff) => {
        const base = rangeByDiff(diff, rng, [4, 8], [6, 12], [8, 16]);
        const hTri = rng.pick([2, 4, 6, 8]);
        const h = rangeByDiff(diff, rng, [4, 7], [5, 10], [7, 14]);
        const g = (base * hTri) / 2;
        const v = g * h;
        return buildRichQuestion({
          expression: `Dreiecksprisma · g=${base}, h_g=${hTri}, h=${h} cm`,
          prompt: 'Berechne erst die Dreiecks-Grundfläche G und dann das Volumen V.',
          correctLabel: fmtUnit(v, 'cm³'),
          wrongLabels: numericDistractors(v, [base * hTri * h, g, Math.round(v / 3)], 'cm³'),
          hint: 'G = (g · h_g) : 2, dann V = G · h.',
          explain: `G = ${g} cm², V = ${g} · ${h} = ${v} cm³.`,
          steps: [
            {label: 'Grundfläche', math: `G = (${base} · ${hTri}) : 2 = ${g} cm²`},
            {label: 'Volumen', math: `V = ${g} · ${h} = ${v} cm³`},
          ],
          visual: {kind: 'solid3d', solid: 'triangularPrism', dimensions: {a: Math.min(base, 8), h: Math.min(h, 9), unit: 'cm'}},
          tag: 'Grafik',
          archetype: 'prisma-tri',
          difficulty: diff,
          rng,
          answerSpec: {kind: 'number', value: v, unit: 'cm³'},
          preferInput: true,
        });
      },
    },
    {
      archetype: 'prisma-mantel',
      build: (rng, diff) => {
        const s = rng.pick([
          {n: 3, solid: 'triangularPrism' as SolidKind, lbl: 'Dreiecksprisma'},
          {n: 5, solid: 'pentagonalPrism' as SolidKind, lbl: 'Fünfecksprisma'},
          {n: 6, solid: 'hexagonalPrism' as SolidKind, lbl: 'Sechsecksprisma'},
        ]);
        const a = rangeByDiff(diff, rng, [2, 5], [3, 7], [4, 10]);
        const h = rangeByDiff(diff, rng, [4, 7], [5, 10], [6, 13]);
        const m = s.n * a * h;
        return buildRichQuestion({
          expression: `Regelm. ${s.lbl} · a=${a} cm, h=${h} cm`,
          prompt: 'Berechne die Mantelfläche M (alle Seitenrechtecke).',
          correctLabel: fmtUnit(m, 'cm²'),
          wrongLabels: numericDistractors(m, [a * h, s.n * a, (s.n - 1) * a * h], 'cm²'),
          hint: `M = u · h mit u = ${s.n} · a.`,
          explain: `u = ${s.n * a} cm → M = ${s.n * a} · ${h} = ${m} cm².`,
          visual: {kind: 'solid3d', solid: s.solid, dimensions: {a, h: Math.min(h, 9), unit: 'cm'}, initialUnfold: 0.6},
          tag: 'Rechnen',
          archetype: 'prisma-mantel',
          difficulty: diff,
          rng,
          answerSpec: {kind: 'number', value: m, unit: 'cm²'},
        });
      },
    },
    {
      archetype: 'prisma-surf',
      build: (rng, diff) => {
        const g = rangeByDiff(diff, rng, [8, 16], [12, 24], [18, 36]);
        const u = rangeByDiff(diff, rng, [10, 18], [14, 26], [18, 34]);
        const h = rangeByDiff(diff, rng, [3, 6], [4, 9], [6, 12]);
        const o = 2 * g + u * h;
        return buildRichQuestion({
          expression: `G = ${g} cm² · u = ${u} cm · h = ${h} cm`,
          prompt: 'Berechne die gesamte Oberfläche O = 2 · G + M.',
          correctLabel: fmtUnit(o, 'cm²'),
          wrongLabels: numericDistractors(o, [g + u * h, u * h, g * h], 'cm²'),
          hint: 'Addiere Grundfläche, Deckfläche (2·G) und Mantel (u·h).',
          explain: `2 · ${g} + ${u * h} = ${o} cm².`,
          visual: {kind: 'solid3d', solid: 'hexagonalPrism', dimensions: {a: 3, h: Math.min(h, 8), unit: 'cm', baseAreaLabel: `G = ${g} cm²`}},
          tag: 'Rechnen',
          archetype: 'prisma-surf',
          difficulty: diff,
          rng,
          answerSpec: {kind: 'number', value: o, unit: 'cm²'},
        });
      },
    },
    {
      archetype: 'prisma-rev-h',
      build: (rng, diff) => {
        const g = rangeByDiff(diff, rng, [6, 14], [12, 24], [16, 36]);
        const h = rangeByDiff(diff, rng, [3, 7], [4, 12], [7, 15]);
        const v = g * h;
        return buildRichQuestion({
          expression: `V = ${v} cm³ · G = ${g} cm²`,
          prompt: 'Wie hoch ist das Prisma (h = ?)?',
          correctLabel: fmtUnit(h, 'cm'),
          wrongLabels: numericDistractors(h, [h * 3, h * 2, v - g], 'cm'),
          hint: 'h = V : G.',
          explain: `${v} : ${g} = ${h} cm.`,
          visual: {kind: 'solid3d', solid: 'triangularPrism', dimensions: {a: 4, h: Math.min(h, 8), unit: 'cm', baseAreaLabel: `G = ${g} cm²`, unknownDimension: 'h'}},
          tag: 'Umkehraufgabe',
          archetype: 'prisma-rev-h',
          difficulty: diff,
          rng,
          answerSpec: {kind: 'number', value: h, unit: 'cm'},
          preferInput: true,
        });
      },
    },
    {
      archetype: 'prisma-tent',
      build: (rng, diff) => {
        const b = rng.pick([2, 3, 4]), hG = rng.pick([2, 3]), len = rangeByDiff(diff, rng, [3, 5], [4, 6], [5, 8]);
        const v = ((b * hG) / 2) * len;
        return buildRichQuestion({
          expression: `Zelt · b=${b} m, h=${hG} m, L=${len} m`,
          story: `Ein Campingzelt (Dreiecksprisma) ist ${b} m breit, ${hG} m hoch und ${len} m lang.`,
          prompt: 'Wie viel m³ Luft sind im Zelt?',
          correctLabel: fmtUnit(v, 'm³'),
          wrongLabels: numericDistractors(v, [b * hG * len, (b * hG) / 2, v * 2], 'm³'),
          hint: 'G = (b · h) : 2, dann mal Länge.',
          explain: `(${b}·${hG}/2)·${len} = ${fmtDe(v)} m³.`,
          visual: {kind: 'solid3d', solid: 'triangularPrism', dimensions: {a: b, h: len, unit: 'm'}},
          tag: 'Alltag',
          archetype: 'prisma-tent',
          difficulty: diff,
          rng,
          answerSpec: {kind: 'number', value: v, unit: 'm³'},
        });
      },
    },
    {
      archetype: 'prisma-error',
      build: (rng, diff) => buildRichQuestion({
        expression: 'Max: V = ⅓ · 18 · 5 = 30 cm³',
        story: 'Max berechnet das Volumen eines Dreiecksprismas (G = 18 cm², h = 5 cm) mit dem Faktor ⅓.',
        prompt: 'Stimmt seine Formel?',
        correctLabel: 'Nein – ⅓ gilt nur für Spitzkörper (richtig: 90 cm³)',
        wrongLabels: ['Ja – weil ein Dreieck 3 Ecken hat', 'Nein – er muss durch 2 teilen (45 cm³)', 'Ja – alle Prismen haben ⅓'],
        hint: 'Ein Prisma hat oben eine volle Deckfläche, keine Spitze!',
        explain: 'V = G · h = 18 · 5 = 90 cm³.',
        visual: {kind: 'solid3d', solid: 'triangularPrism', dimensions: {a: 4, h: 5, unit: 'cm'}},
        tag: 'Fehlersuche',
        archetype: 'prisma-error',
        difficulty: diff,
        rng,
        forceChoice: true,
      }),
    },
  ];
}

// 6. Zylinder
function zylinderFactories(): ArchetypeFactory[] {
  return [
    {
      archetype: 'cyl-vol',
      build: (rng, diff) => {
        const r = rangeByDiff(diff, rng, [2, 5], [3, 7], [4, 10]);
        const h = rangeByDiff(diff, rng, [3, 7], [4, 11], [6, 15]);
        const c = r * r * h;
        return buildRichQuestion({
          expression: `r = ${r} cm · h = ${h} cm`,
          prompt: 'Berechne das Volumen V des Zylinders (exakt mit π).',
          correctLabel: piLabel(c, 'cm³'),
          wrongLabels: piDistractors(c, [2 * r * h, r * h, Math.round(c / 3), 2 * c], 'cm³'),
          hint: 'V = π · r² · h.',
          explain: `V = π · ${r}² · ${h} = ${c}π cm³.`,
          steps: [{label: 'Formel', math: `V = π · ${r}² · ${h} = ${c}π cm³`}],
          visual: {kind: 'solid3d', solid: 'cylinder', dimensions: {r, h: Math.min(h, 10), unit: 'cm'}},
          tag: 'Rechnen',
          archetype: 'cyl-vol',
          difficulty: diff,
          rng,
          answerSpec: {kind: 'piMultiple', coefficient: c, unit: 'cm³', quickKeys: ['π', ',']},
        });
      },
    },
    {
      archetype: 'cyl-label',
      build: (rng, diff) => {
        const r = rangeByDiff(diff, rng, [2, 5], [3, 6], [4, 9]);
        const h = rangeByDiff(diff, rng, [5, 9], [7, 13], [10, 17]);
        const c = 2 * r * h;
        return buildRichQuestion({
          expression: `Dose · r = ${r} cm · h = ${h} cm`,
          story: `Eine Suppendose (r = ${r} cm, h = ${h} cm) erhält rundherum ein Etikett (ohne Deckel/Boden).`,
          prompt: 'Wie groß ist das Etikett (Mantelfläche M mit π)?',
          correctLabel: piLabel(c, 'cm²'),
          wrongLabels: piDistractors(c, [r * r * h, r * h, 2 * r * r + c], 'cm²'),
          hint: 'M = 2 · π · r · h.',
          explain: `M = 2 · π · ${r} · ${h} = ${c}π cm².`,
          visual: {kind: 'solid3d', solid: 'cylinder', dimensions: {r, h: Math.min(h, 9), unit: 'cm'}, initialUnfold: 0.55},
          tag: 'Alltag',
          archetype: 'cyl-label',
          difficulty: diff,
          rng,
          answerSpec: {kind: 'piMultiple', coefficient: c, unit: 'cm²', quickKeys: ['π', ',']},
        });
      },
    },
    {
      archetype: 'cyl-surf',
      build: (rng, diff) => {
        const r = rangeByDiff(diff, rng, [2, 4], [3, 6], [4, 8]);
        const h = rangeByDiff(diff, rng, [3, 6], [5, 9], [7, 12]);
        const c = 2 * r * r + 2 * r * h;
        return buildRichQuestion({
          expression: `r = ${r} cm · h = ${h} cm`,
          prompt: 'Berechne die gesamte Oberfläche O = 2πr² + 2πrh (mit π).',
          correctLabel: piLabel(c, 'cm²'),
          wrongLabels: piDistractors(c, [r * r + 2 * r * h, 2 * r * h, r * r * h], 'cm²'),
          hint: '2 Kreise (2πr²) plus Mantel (2πrh).',
          explain: `2G = ${2 * r * r}π, M = ${2 * r * h}π → O = ${c}π cm².`,
          visual: {kind: 'solid3d', solid: 'cylinder', dimensions: {r, h: Math.min(h, 9), unit: 'cm'}, initialUnfold: 0.78},
          tag: 'Grafik',
          archetype: 'cyl-surf',
          difficulty: diff,
          rng,
          answerSpec: {kind: 'piMultiple', coefficient: c, unit: 'cm²', quickKeys: ['π', ',']},
        });
      },
    },
    {
      archetype: 'cyl-rev-h',
      build: (rng, diff) => {
        const r = rangeByDiff(diff, rng, [2, 4], [3, 6], [4, 9]);
        const h = rangeByDiff(diff, rng, [3, 7], [5, 12], [7, 16]);
        const c = r * r * h;
        return buildRichQuestion({
          expression: `V = ${c}π cm³ · r = ${r} cm`,
          prompt: `Wie hoch ist der Zylinder (h = ?)?`,
          correctLabel: fmtUnit(h, 'cm'),
          wrongLabels: numericDistractors(h, [Math.round(c / r), Math.round(c / (2 * r)), h * 2], 'cm'),
          hint: 'h = V : (π · r²) – das π kürzt sich weg!',
          explain: `${c} : ${r * r} = ${h} cm.`,
          visual: {kind: 'solid3d', solid: 'cylinder', dimensions: {r, h: Math.min(h, 9), unit: 'cm', unknownDimension: 'h'}},
          tag: 'Umkehraufgabe',
          archetype: 'cyl-rev-h',
          difficulty: diff,
          rng,
          answerSpec: {kind: 'number', value: h, unit: 'cm'},
          preferInput: true,
        });
      },
    },
    {
      archetype: 'cyl-diam',
      build: (rng, diff) => {
        const r = rangeByDiff(diff, rng, [2, 4], [3, 6], [5, 8]);
        const d = 2 * r;
        const h = rangeByDiff(diff, rng, [4, 7], [5, 10], [6, 12]);
        const c = r * r * h;
        return buildRichQuestion({
          expression: `d = ${d} cm · h = ${h} cm`,
          prompt: `Achtung, Durchmesser! Berechne das Volumen V (mit π).`,
          correctLabel: piLabel(c, 'cm³'),
          wrongLabels: piDistractors(c, [d * d * h, d * h, 2 * r * h], 'cm³'),
          hint: 'Erst halbieren: r = d : 2!',
          explain: `r = ${r} cm → V = π · ${r}² · ${h} = ${c}π cm³.`,
          visual: {kind: 'solid3d', solid: 'cylinder', dimensions: {r, h: Math.min(h, 9), unit: 'cm'}},
          tag: 'Rechnen',
          archetype: 'cyl-diam',
          difficulty: diff,
          rng,
          answerSpec: {kind: 'piMultiple', coefficient: c, unit: 'cm³', quickKeys: ['π', ',']},
        });
      },
    },
    {
      archetype: 'cyl-scale',
      build: (rng, diff) => buildRichQuestion({
        expression: 'r → 2r · h bleibt gleich',
        prompt: 'Verdoppelt man den Radius r eines Zylinders, wie ändert sich das Volumen V?',
        correctLabel: 'Es vervierfacht sich (× 4)',
        wrongLabels: ['Es verdoppelt sich (× 2)', 'Es verachtfacht sich (× 8)', 'Es bleibt gleich'],
        hint: 'In V = π · r² · h wird r quadriert: (2r)² = 4r².',
        explain: 'Das Volumen wird genau 4-mal so groß.',
        visual: {kind: 'solid3d', solid: 'cylinder', dimensions: {r: 4, h: 5, unit: 'cm'}},
        tag: 'Vergleich',
        archetype: 'cyl-scale',
        difficulty: diff,
        rng,
        forceChoice: true,
      }),
    },
    {
      archetype: 'cyl-liters',
      build: (rng, diff) => {
        const r = rng.pick([2, 3, 4]);
        const h = rangeByDiff(diff, rng, [5, 8], [6, 10], [8, 12]);
        const l = Math.round(Math.PI * r * r * h);
        return buildRichQuestion({
          expression: `Regenfass · r=${r} dm, h=${h} dm`,
          story: `Ein rundes Regenfass hat Radius r = ${r} dm und Höhe h = ${h} dm.`,
          prompt: 'Wie viele Liter passen ungefähr hinein? (auf ganze Liter gerundet)',
          correctLabel: `${l} l`,
          wrongLabels: numericDistractors(l, [r * r * h, Math.round(2 * Math.PI * r * h), Math.round(l / 3)], 'l', 0),
          hint: 'V = π · r² · h liefert direkt dm³ = Liter (π ≈ 3,14).',
          explain: `${r * r * h}π ≈ ${l} l.`,
          visual: {kind: 'solid3d', solid: 'cylinder', dimensions: {r, h: Math.min(h, 9), unit: 'dm'}},
          tag: 'Einheiten',
          archetype: 'cyl-liters',
          difficulty: diff,
          rng,
          answerSpec: {kind: 'number', value: l, tolerance: Math.max(2, Math.round(l * 0.015)), unit: 'l'},
        });
      },
    },
  ];
}

// 7. Pyramide
function pyramideFactories(): ArchetypeFactory[] {
  return [
    {
      archetype: 'pyr-vol',
      build: (rng, diff) => {
        const a = rangeByDiff(diff, rng, [3, 6], [4, 9], [6, 12]);
        const h = rng.pick(diff === 'leicht' ? [3, 6, 9] : [3, 6, 9, 12, 15]);
        const v = (a * a * h) / 3;
        return buildRichQuestion({
          expression: `Pyramide · a = ${a} cm · h = ${h} cm`,
          prompt: 'Berechne das Volumen V der quadratischen Pyramide.',
          correctLabel: fmtUnit(v, 'cm³'),
          wrongLabels: numericDistractors(v, [a * a * h, (a * a * h) / 2, a * h], 'cm³'),
          hint: 'Spitzkörper: V = ⅓ · a² · h.',
          explain: `(${a * a} · ${h}) : 3 = ${v} cm³.`,
          steps: [
            {label: 'Grundfläche', math: `G = ${a}² = ${a * a} cm²`},
            {label: 'Volumen', math: `V = ⅓ · ${a * a} · ${h} = ${v} cm³`},
          ],
          visual: {kind: 'solid3d', solid: 'squarePyramid', dimensions: {a, h: Math.min(h, 10), unit: 'cm'}},
          tag: 'Rechnen',
          archetype: 'pyr-vol',
          difficulty: diff,
          rng,
          answerSpec: {kind: 'number', value: v, unit: 'cm³'},
        });
      },
    },
    {
      archetype: 'pyr-surf',
      build: (rng, diff) => {
        const a = rangeByDiff(diff, rng, [4, 6], [6, 10], [8, 14]);
        const hs = rangeByDiff(diff, rng, [5, 8], [6, 12], [9, 15]);
        const o = a * a + 2 * a * hs;
        return buildRichQuestion({
          expression: `a = ${a} cm · hₛ = ${hs} cm`,
          prompt: 'Berechne die Oberfläche O = a² + 2 · a · hₛ.',
          correctLabel: fmtUnit(o, 'cm²'),
          wrongLabels: numericDistractors(o, [2 * a * hs, a * a + a * hs, a * a + 4 * a * hs], 'cm²'),
          hint: '4 Dreiecke: M = 2 · a · hₛ, plus Quadrat G = a².',
          explain: `${a * a} + ${2 * a * hs} = ${o} cm².`,
          visual: {kind: 'solid3d', solid: 'squarePyramid', dimensions: {a: Math.min(a, 8), h: Math.min(hs, 9), unit: 'cm'}, initialUnfold: 0.72},
          tag: 'Grafik',
          archetype: 'pyr-surf',
          difficulty: diff,
          rng,
          answerSpec: {kind: 'number', value: o, unit: 'cm²'},
        });
      },
    },
    {
      archetype: 'pyr-slant',
      build: (rng, diff) => {
        const [halfA, h, hs] = rng.pick(diff === 'leicht' ? PYTH_TRIPLES.slice(0, 2) : PYTH_TRIPLES.slice(0, 4));
        const a = halfA * 2;
        return buildRichQuestion({
          expression: `a = ${a} cm · h = ${h} cm → hₛ = ?`,
          prompt: 'Berechne mit dem Röntgen-Dreieck (Pythagoras) die Seitenhöhe hₛ.',
          correctLabel: fmtUnit(hs, 'cm'),
          wrongLabels: numericDistractors(hs, [halfA + h, Math.round(Math.hypot(a, h)), Math.abs(h - halfA)], 'cm'),
          hint: `Katheten sind a/2 = ${halfA} cm und h = ${h} cm!`,
          explain: `√(${halfA}² + ${h}²) = √${hs * hs} = ${hs} cm.`,
          visual: {kind: 'solid3d', solid: 'squarePyramid', dimensions: {a: Math.min(a, 10), h: Math.min(h, 10), unit: 'cm'}, initialXray: true},
          tag: 'Grafik',
          archetype: 'pyr-slant',
          difficulty: diff,
          rng,
          answerSpec: {kind: 'number', value: hs, unit: 'cm'},
          preferInput: true,
        });
      },
    },
    {
      archetype: 'pyr-rev-h',
      build: (rng, diff) => {
        const a = rangeByDiff(diff, rng, [3, 6], [4, 8], [6, 12]);
        const h = rng.pick([3, 6, 9, 12, 15]);
        const v = (a * a * h) / 3;
        return buildRichQuestion({
          expression: `V = ${v} cm³ · a = ${a} cm`,
          prompt: 'Wie hoch ist die quadratische Pyramide (h = ?)?',
          correctLabel: fmtUnit(h, 'cm'),
          wrongLabels: numericDistractors(h, [Math.round(v / (a * a)), h * 2, h + 3], 'cm'),
          hint: 'h = (3 · V) : a² — nicht vergessen mal 3!',
          explain: `(3 · ${v}) : ${a * a} = ${h} cm.`,
          visual: {kind: 'solid3d', solid: 'squarePyramid', dimensions: {a, h: Math.min(h, 9), unit: 'cm', unknownDimension: 'h'}},
          tag: 'Umkehraufgabe',
          archetype: 'pyr-rev-h',
          difficulty: diff,
          rng,
          answerSpec: {kind: 'number', value: h, unit: 'cm'},
          preferInput: true,
        });
      },
    },
    {
      archetype: 'pyr-glass',
      build: (rng, diff) => {
        const a = rng.pick([4, 6, 8]), hs = rng.pick([3, 5, 6, 7]);
        const m = 2 * a * hs;
        return buildRichQuestion({
          expression: `Glasdach · a=${a} m · hₛ=${hs} m`,
          story: `Ein Museum bekommt eine quadratische Glaspyramide als Dach (ohne Boden).`,
          prompt: 'Wie viel m² Glas werden für die 4 Seitenflächen benötigt?',
          correctLabel: fmtUnit(m, 'm²'),
          wrongLabels: numericDistractors(m, [a * a + m, 4 * a * hs, a * hs], 'm²'),
          hint: 'Nur Mantel: M = 2 · a · hₛ.',
          explain: `2 · ${a} · ${hs} = ${m} m².`,
          visual: {kind: 'solid3d', solid: 'squarePyramid', dimensions: {a, h: Math.min(hs, 7), unit: 'm'}},
          tag: 'Alltag',
          archetype: 'pyr-glass',
          difficulty: diff,
          rng,
          answerSpec: {kind: 'number', value: m, unit: 'm²'},
        });
      },
    },
    {
      archetype: 'pyr-compare',
      build: (rng, diff) => {
        const vq = rng.pick([90, 120, 150, 180, 240]);
        return buildRichQuestion({
          expression: `Quader: V = ${vq} cm³`,
          prompt: `Ein Quader und eine Pyramide haben gleiche Grundfläche und Höhe. Wie viel fasst die Pyramide?`,
          correctLabel: fmtUnit(vq / 3, 'cm³'),
          wrongLabels: numericDistractors(vq / 3, [vq / 2, vq, vq * 3], 'cm³'),
          hint: '3 Pyramiden füllen 1 Quader.',
          explain: `${vq} : 3 = ${vq / 3} cm³.`,
          visual: {kind: 'solid3d', solid: 'squarePyramid', dimensions: {a: 5, h: 6, unit: 'cm'}},
          tag: 'Vergleich',
          archetype: 'pyr-compare',
          difficulty: diff,
          rng,
          answerSpec: {kind: 'number', value: vq / 3, unit: 'cm³'},
        });
      },
    },
    {
      archetype: 'pyr-error',
      build: (rng, diff) => buildRichQuestion({
        expression: 'Ben: V = 6² · 5 = 180 cm³',
        story: 'Ben berechnet das Volumen einer quadratischen Pyramide (a = 6 cm, h = 5 cm).',
        prompt: 'Welcher Fehler ist ihm passiert?',
        correctLabel: 'Faktor ⅓ vergessen (richtig: 60 cm³)',
        wrongLabels: ['Durch 2 teilen vergessen (90 cm³)', 'Mit 4 malnehmen vergessen', 'Alles stimmt'],
        hint: 'Pyramiden sind Spitzkörper!',
        explain: 'V = ⅓ · 36 · 5 = 60 cm³.',
        visual: {kind: 'solid3d', solid: 'squarePyramid', dimensions: {a: 6, h: 5, unit: 'cm'}},
        tag: 'Fehlersuche',
        archetype: 'pyr-error',
        difficulty: diff,
        rng,
        forceChoice: true,
      }),
    },
  ];
}

// 8. Kegel
function kegelFactories(): ArchetypeFactory[] {
  return [
    {
      archetype: 'cone-vol',
      build: (rng, diff) => {
        const r = rangeByDiff(diff, rng, [2, 5], [3, 7], [4, 9]);
        const h = rng.pick(diff === 'leicht' ? [3, 6, 9] : [3, 6, 9, 12, 15]);
        const c = (r * r * h) / 3;
        return buildRichQuestion({
          expression: `r = ${r} cm · h = ${h} cm`,
          prompt: 'Berechne das Volumen V des Kegels (exakt mit π).',
          correctLabel: piLabel(c, 'cm³'),
          wrongLabels: piDistractors(c, [r * r * h, (r * r * h) / 2, r * h], 'cm³'),
          hint: 'V = ⅓ · π · r² · h.',
          explain: `(${r * r} · ${h}) : 3 · π = ${c}π cm³.`,
          visual: {kind: 'solid3d', solid: 'cone', dimensions: {r, h: Math.min(h, 10), unit: 'cm'}},
          tag: 'Rechnen',
          archetype: 'cone-vol',
          difficulty: diff,
          rng,
          answerSpec: {kind: 'piMultiple', coefficient: c, unit: 'cm³', quickKeys: ['π', ',']},
        });
      },
    },
    {
      archetype: 'cone-slant',
      build: (rng, diff) => {
        const [r, h, s] = rng.pick(diff === 'leicht' ? PYTH_TRIPLES.slice(0, 2) : PYTH_TRIPLES);
        return buildRichQuestion({
          expression: `r = ${r} cm · h = ${h} cm → s = ?`,
          prompt: 'Berechne die schräge Mantellinie s des Kegels.',
          correctLabel: fmtUnit(s, 'cm'),
          wrongLabels: numericDistractors(s, [r + h, Math.abs(h - r), r * h], 'cm'),
          hint: 's = √(r² + h²).',
          explain: `√(${r}² + ${h}²) = √${s * s} = ${s} cm.`,
          visual: {kind: 'solid3d', solid: 'cone', dimensions: {r: Math.min(r, 8), h: Math.min(h, 10), unit: 'cm'}, initialXray: true},
          tag: 'Grafik',
          archetype: 'cone-slant',
          difficulty: diff,
          rng,
          answerSpec: {kind: 'number', value: s, unit: 'cm'},
          preferInput: true,
        });
      },
    },
    {
      archetype: 'cone-hat',
      build: (rng, diff) => {
        const [r, h, s] = rng.pick(PYTH_TRIPLES.slice(0, 4));
        const c = r * s;
        return buildRichQuestion({
          expression: `Partyhut · r=${r} cm · s=${s} cm`,
          story: `Ein Partyhut (unten offen!) hat Radius r = ${r} cm und Mantellinie s = ${s} cm.`,
          prompt: 'Wie groß ist die Papierfläche (Mantel M mit π)?',
          correctLabel: piLabel(c, 'cm²'),
          wrongLabels: piDistractors(c, [r * r + c, 2 * r * s, r * h], 'cm²'),
          hint: 'M = π · r · s.',
          explain: `π · ${r} · ${s} = ${c}π cm².`,
          visual: {kind: 'solid3d', solid: 'cone', dimensions: {r, h: Math.min(h, 9), unit: 'cm'}, initialUnfold: 0.65},
          tag: 'Alltag',
          archetype: 'cone-hat',
          difficulty: diff,
          rng,
          answerSpec: {kind: 'piMultiple', coefficient: c, unit: 'cm²', quickKeys: ['π']},
        });
      },
    },
    {
      archetype: 'cone-surf',
      build: (rng, diff) => {
        const [r, h, s] = rng.pick(PYTH_TRIPLES.slice(0, 3));
        const c = r * (r + s);
        return buildRichQuestion({
          expression: `r = ${r} cm · s = ${s} cm`,
          prompt: 'Berechne die Oberfläche O = πr² + πrs (mit π).',
          correctLabel: piLabel(c, 'cm²'),
          wrongLabels: piDistractors(c, [r * s, r * r, r * (r + h)], 'cm²'),
          hint: 'Grundkreis + Mantel.',
          explain: `${r * r}π + ${r * s}π = ${c}π cm².`,
          visual: {kind: 'solid3d', solid: 'cone', dimensions: {r, h, unit: 'cm'}, initialUnfold: 0.8},
          tag: 'Rechnen',
          archetype: 'cone-surf',
          difficulty: diff,
          rng,
          answerSpec: {kind: 'piMultiple', coefficient: c, unit: 'cm²', quickKeys: ['π']},
        });
      },
    },
    {
      archetype: 'cone-rev-h',
      build: (rng, diff) => {
        const r = rangeByDiff(diff, rng, [2, 4], [3, 6], [4, 7]);
        const h = rng.pick([3, 6, 9, 12]);
        const c = (r * r * h) / 3;
        return buildRichQuestion({
          expression: `V = ${c}π cm³ · r = ${r} cm`,
          prompt: 'Wie hoch ist der Kegel (h = ?)?',
          correctLabel: fmtUnit(h, 'cm'),
          wrongLabels: numericDistractors(h, [h / 3, Math.round(c / r), h * 2], 'cm'),
          hint: 'h = (3 · V) : (π · r²).',
          explain: `(3 · ${c}) : ${r * r} = ${h} cm.`,
          visual: {kind: 'solid3d', solid: 'cone', dimensions: {r, h: Math.min(h, 9), unit: 'cm', unknownDimension: 'h'}},
          tag: 'Umkehraufgabe',
          archetype: 'cone-rev-h',
          difficulty: diff,
          rng,
          answerSpec: {kind: 'number', value: h, unit: 'cm'},
          preferInput: true,
        });
      },
    },
    {
      archetype: 'cone-compare',
      build: (rng, diff) => {
        const k = rng.pick([16, 24, 30, 45]);
        return buildRichQuestion({
          expression: `Kegel: V = ${k}π cm³`,
          prompt: 'Welches Volumen hat ein Zylinder mit gleichem r und h?',
          correctLabel: piLabel(k * 3, 'cm³'),
          wrongLabels: piDistractors(k * 3, [k * 2, k, Math.round(k / 3)], 'cm³'),
          hint: 'Zylinder = 3 · Kegel.',
          explain: `3 · ${k}π = ${k * 3}π cm³.`,
          visual: {kind: 'solid3d', solid: 'cone', dimensions: {r: 3, h: 6, unit: 'cm'}},
          tag: 'Vergleich',
          archetype: 'cone-compare',
          difficulty: diff,
          rng,
          answerSpec: {kind: 'piMultiple', coefficient: k * 3, unit: 'cm³', quickKeys: ['π']},
        });
      },
    },
    {
      archetype: 'cone-error',
      build: (rng, diff) => buildRichQuestion({
        expression: 'Paul: M = π · 3 · 4 = 12π cm² (r=3, h=4, s=5)',
        story: 'Paul berechnet die Mantelfläche eines Kegels.',
        prompt: 'Was hat Paul verwechselt?',
        correctLabel: 'Höhe h statt Mantellinie s = 5 eingesetzt (richtig: 15π cm²)',
        wrongLabels: ['Durch 3 teilen vergessen', 'r² statt r vergessen', 'Alles richtig'],
        hint: 'Außen am Mantel liegt die schräge Strecke s!',
        explain: 'M = π · 3 · 5 = 15π cm².',
        visual: {kind: 'solid3d', solid: 'cone', dimensions: {r: 3, h: 4, unit: 'cm'}, initialXray: true},
        tag: 'Fehlersuche',
        archetype: 'cone-error',
        difficulty: diff,
        rng,
        forceChoice: true,
      }),
    },
  ];
}

// 9. Pyramiden- und Kegelstumpf
function stumpfFactories(): ArchetypeFactory[] {
  return [
    {
      archetype: 'frust-cone',
      build: (rng, diff) => {
        const r = rangeByDiff(diff, rng, [1, 2], [2, 3], [2, 4]);
        const R = r + rangeByDiff(diff, rng, [1, 2], [2, 3], [2, 5]);
        const h = rng.pick([3, 6, 9]);
        const br = R * R + R * r + r * r;
        const c = (h / 3) * br;
        return buildRichQuestion({
          expression: `Kegelstumpf · R=${R}, r=${r}, h=${h} cm`,
          prompt: 'Berechne das Volumen V (exakt mit π).',
          correctLabel: piLabel(c, 'cm³'),
          wrongLabels: piDistractors(c, [h * br, (h / 3) * (R * R + r * r), (h / 3) * R * R], 'cm³'),
          hint: 'V = (h/3) · π · (R² + R·r + r²).',
          explain: `${h / 3} · (${R * R} + ${R * r} + ${r * r})π = ${c}π cm³.`,
          visual: {kind: 'solid3d', solid: 'coneFrustum', dimensions: {R, r, h, unit: 'cm'}},
          tag: 'Rechnen',
          archetype: 'frust-cone',
          difficulty: diff,
          rng,
          answerSpec: {kind: 'piMultiple', coefficient: c, unit: 'cm³', quickKeys: ['π']},
        });
      },
    },
    {
      archetype: 'frust-pyr',
      build: (rng, diff) => {
        const b = rangeByDiff(diff, rng, [2, 3], [2, 4], [3, 6]);
        const a = b + rangeByDiff(diff, rng, [2, 3], [2, 4], [3, 6]);
        const h = rng.pick([3, 6, 9]);
        const br = a * a + a * b + b * b;
        const v = (h / 3) * br;
        return buildRichQuestion({
          expression: `Pyramidenstumpf · a=${a}, b=${b}, h=${h} cm`,
          prompt: 'Berechne das Volumen V des Pyramidenstumpfs.',
          correctLabel: fmtUnit(v, 'cm³'),
          wrongLabels: numericDistractors(v, [h * br, (h / 3) * (a * a + b * b), (h / 3) * a * a], 'cm³'),
          hint: 'V = (h/3) · (a² + a·b + b²).',
          explain: `${h / 3} · ${br} = ${v} cm³.`,
          visual: {kind: 'solid3d', solid: 'pyramidFrustum', dimensions: {a, b, h, unit: 'cm'}},
          tag: 'Grafik',
          archetype: 'frust-pyr',
          difficulty: diff,
          rng,
          answerSpec: {kind: 'number', value: v, unit: 'cm³'},
          preferInput: true,
        });
      },
    },
    {
      archetype: 'frust-diff',
      build: (rng, diff) => {
        const big = rng.pick([80, 120, 160, 240]);
        const top = big / 8;
        const res = big - top;
        return buildRichQuestion({
          expression: `Gesamt: ${big} cm³ · Spitze: ${top} cm³`,
          story: `Von einer Pyramide (${big} cm³) wird die Spitze (${top} cm³) abgeschnitten.`,
          prompt: 'Wie groß ist das Volumen des Stumpfs?',
          correctLabel: fmtUnit(res, 'cm³'),
          wrongLabels: numericDistractors(res, [big + top, big / 2, top], 'cm³'),
          hint: 'Große Pyramide minus Spitze.',
          explain: `${big} − ${top} = ${res} cm³.`,
          visual: {kind: 'solid3d', solid: 'pyramidFrustum', dimensions: {a: 6, b: 3, h: 4, unit: 'cm'}},
          tag: 'Vergleich',
          archetype: 'frust-diff',
          difficulty: diff,
          rng,
          answerSpec: {kind: 'number', value: res, unit: 'cm³'},
        });
      },
    },
    {
      archetype: 'frust-pot',
      build: (rng, diff) => {
        const r = 1, R = rng.pick([2, 3]), h = 3;
        const br = R * R + R * r + r * r;
        const approx = Math.round(Math.PI * br * 10) / 10;
        return buildRichQuestion({
          expression: `Blumentopf · R=${R}, r=${r}, h=${h} dm`,
          story: `Ein runder Blumentopf hat R = ${R} dm, r = ${r} dm und h = ${h} dm.`,
          prompt: 'Wie viel Liter Erde passen ungefähr hinein? (1 Nachkommastelle)',
          correctLabel: fmtUnit(approx, 'l', 1),
          wrongLabels: numericDistractors(approx, [br, Math.round(Math.PI * R * R * h * 10) / 10], 'l', 1),
          hint: 'h/3 = 1 → V = π · (R² + Rr + r²) Liter.',
          explain: `${br}π ≈ ${fmtDe(approx, 1)} l.`,
          visual: {kind: 'solid3d', solid: 'coneFrustum', dimensions: {R, r, h, unit: 'dm'}},
          tag: 'Alltag',
          archetype: 'frust-pot',
          difficulty: diff,
          rng,
          answerSpec: {kind: 'number', value: approx, tolerance: 0.3, unit: 'l'},
        });
      },
    },
    {
      archetype: 'frust-rev-h',
      build: (rng, diff) => {
        const a = 4, b = 2, br = 28;
        const m = rangeByDiff(diff, rng, [1, 3], [2, 4], [3, 6]);
        const h = m * 3, v = m * br;
        return buildRichQuestion({
          expression: `V = ${v} cm³ · a = 4 cm · b = 2 cm`,
          prompt: 'Finde die Höhe h des Pyramidenstumpfs.',
          correctLabel: fmtUnit(h, 'cm'),
          wrongLabels: numericDistractors(h, [m, h + 3, h * 2], 'cm'),
          hint: '4² + 4·2 + 2² = 28. Dann h = (3 · V) : 28.',
          explain: `(3 · ${v}) : 28 = ${h} cm.`,
          visual: {kind: 'solid3d', solid: 'pyramidFrustum', dimensions: {a, b, h: Math.min(h, 8), unit: 'cm', unknownDimension: 'h'}},
          tag: 'Umkehraufgabe',
          archetype: 'frust-rev-h',
          difficulty: diff,
          rng,
          answerSpec: {kind: 'number', value: h, unit: 'cm'},
          preferInput: true,
        });
      },
    },
    {
      archetype: 'frust-error',
      build: (rng, diff) => buildRichQuestion({
        expression: 'V = (h/3) · π · (R² + r²)',
        prompt: 'Welcher Summand fehlt in dieser Kegelstumpf-Formel?',
        correctLabel: '+ R · r',
        wrongLabels: ['+ 2 · R · r', '− R · r', '+ R + r'],
        hint: 'Zwischen R² und r² steht das gemischte Produkt.',
        explain: 'Vollständig: V = (h/3) · π · (R² + R·r + r²).',
        visual: {kind: 'solid3d', solid: 'coneFrustum', dimensions: {R: 4, r: 2, h: 5, unit: 'cm'}},
        tag: 'Fehlersuche',
        archetype: 'frust-error',
        difficulty: diff,
        rng,
        forceChoice: true,
      }),
    },
  ];
}

// 10. Kugel
function kugelFactories(): ArchetypeFactory[] {
  return [
    {
      archetype: 'sph-vol',
      build: (rng, diff) => {
        const r = rng.pick(diff === 'leicht' ? [3, 6] : diff === 'mittel' ? [3, 6, 9] : [3, 6, 9, 12]);
        const c = (4 * r ** 3) / 3;
        return buildRichQuestion({
          expression: `Kugel · r = ${r} cm`,
          prompt: 'Berechne das Volumen V der Kugel (mit π).',
          correctLabel: piLabel(c, 'cm³'),
          wrongLabels: piDistractors(c, [4 * r * r, 4 * r ** 3, r ** 3 / 3], 'cm³'),
          hint: 'V = ⁴⁄₃ · π · r³.',
          explain: `⁴⁄₃ · ${r ** 3}π = ${c}π cm³.`,
          visual: {kind: 'solid3d', solid: 'sphere', dimensions: {r: Math.min(r, 8), unit: 'cm'}},
          tag: 'Rechnen',
          archetype: 'sph-vol',
          difficulty: diff,
          rng,
          answerSpec: {kind: 'piMultiple', coefficient: c, unit: 'cm³', quickKeys: ['π']},
        });
      },
    },
    {
      archetype: 'sph-surf',
      build: (rng, diff) => {
        const r = rangeByDiff(diff, rng, [2, 5], [3, 8], [5, 12]);
        const c = 4 * r * r;
        return buildRichQuestion({
          expression: `Kugel · r = ${r} cm`,
          prompt: 'Berechne den Oberflächeninhalt O (mit π).',
          correctLabel: piLabel(c, 'cm²'),
          wrongLabels: piDistractors(c, [r * r, 2 * r * r, 4 * r], 'cm²'),
          hint: 'O = 4 · π · r².',
          explain: `4 · ${r * r}π = ${c}π cm².`,
          visual: {kind: 'solid3d', solid: 'sphere', dimensions: {r: Math.min(r, 8), unit: 'cm'}},
          tag: 'Rechnen',
          archetype: 'sph-surf',
          difficulty: diff,
          rng,
          answerSpec: {kind: 'piMultiple', coefficient: c, unit: 'cm²', quickKeys: ['π']},
        });
      },
    },
    {
      archetype: 'sph-diam',
      build: (rng, diff) => {
        const r = rangeByDiff(diff, rng, [2, 5], [3, 7], [5, 10]);
        const d = 2 * r, c = 4 * r * r;
        return buildRichQuestion({
          expression: `Ball · d = ${d} cm`,
          story: `Ein Ball hat den Durchmesser d = ${d} cm.`,
          prompt: 'Wie groß ist seine Oberfläche O (mit π)?',
          correctLabel: piLabel(c, 'cm²'),
          wrongLabels: piDistractors(c, [4 * d * d, 2 * r * r, r * r], 'cm²'),
          hint: 'Erst r = d : 2 bestimmen (oder O = π · d²).',
          explain: `r = ${r} cm → O = 4 · ${r}²π = ${c}π cm².`,
          visual: {kind: 'solid3d', solid: 'sphere', dimensions: {r: Math.min(r, 8), unit: 'cm'}},
          tag: 'Alltag',
          archetype: 'sph-diam',
          difficulty: diff,
          rng,
          answerSpec: {kind: 'piMultiple', coefficient: c, unit: 'cm²', quickKeys: ['π']},
        });
      },
    },
    {
      archetype: 'sph-rev-r',
      build: (rng, diff) => {
        const r = rangeByDiff(diff, rng, [2, 5], [3, 8], [6, 12]);
        const c = 4 * r * r;
        return buildRichQuestion({
          expression: `O = ${c}π cm²`,
          prompt: 'Welchen Radius r hat die Kugel?',
          correctLabel: fmtUnit(r, 'cm'),
          wrongLabels: numericDistractors(r, [r * r, r * 2, r + 2], 'cm'),
          hint: 'Erst durch 4π teilen, dann die Wurzel ziehen!',
          explain: `r² = ${c} : 4 = ${r * r} → r = ${r} cm.`,
          visual: {kind: 'solid3d', solid: 'sphere', dimensions: {r: Math.min(r, 8), unit: 'cm', unknownDimension: 'r'}},
          tag: 'Umkehraufgabe',
          archetype: 'sph-rev-r',
          difficulty: diff,
          rng,
          answerSpec: {kind: 'number', value: r, unit: 'cm'},
          preferInput: true,
        });
      },
    },
    {
      archetype: 'sph-hemi',
      build: (rng, diff) => {
        const r = rng.pick([3, 6]);
        const half = (2 * r ** 3) / 3;
        return buildRichQuestion({
          expression: `Halbkugel · r = ${r} cm`,
          story: `Eine Müslischale ist eine Halbkugel mit Radius r = ${r} cm.`,
          prompt: 'Wie groß ist ihr Volumen (mit π)?',
          correctLabel: piLabel(half, 'cm³'),
          wrongLabels: piDistractors(half, [half * 2, 2 * r * r, half / 2], 'cm³'),
          hint: 'Halbiere das Kugelvolumen: V = ⅔ · π · r³.',
          explain: `⅔ · ${r ** 3}π = ${half}π cm³.`,
          visual: {kind: 'solid3d', solid: 'sphere', dimensions: {r, unit: 'cm'}, initialXray: true},
          tag: 'Alltag',
          archetype: 'sph-hemi',
          difficulty: diff,
          rng,
          answerSpec: {kind: 'piMultiple', coefficient: half, unit: 'cm³', quickKeys: ['π']},
        });
      },
    },
    {
      archetype: 'sph-scale',
      build: (rng, diff) => {
        const askVol = rng.chance(0.55);
        return buildRichQuestion({
          expression: 'Radius r → 2 · r',
          prompt: askVol
            ? 'Verdoppelt sich der Kugelradius, wie wächst das VOLUMEN?'
            : 'Verdoppelt sich der Kugelradius, wie wächst die OBERFLÄCHE?',
          correctLabel: askVol ? 'Es verachtfacht sich (× 8)' : 'Sie vervierfacht sich (× 4)',
          wrongLabels: askVol
            ? ['× 2', '× 4', '× 6']
            : ['× 2', '× 8', '× 3'],
          hint: askVol ? '2³ = 8!' : '2² = 4!',
          explain: askVol ? 'r³ wächst mit 2³ = 8.' : 'r² wächst mit 2² = 4.',
          visual: {kind: 'solid3d', solid: 'sphere', dimensions: {r: 4, unit: 'cm'}},
          tag: 'Vergleich',
          archetype: 'sph-scale',
          difficulty: diff,
          rng,
          forceChoice: true,
        });
      },
    },
    {
      archetype: 'sph-error',
      build: (rng, diff) => buildRichQuestion({
        expression: 'Clara: V = ⁴⁄₃ · π · 3² = 12π cm³',
        prompt: 'Finde den Fehler in Claras Kugelvolumen-Rechnung!',
        correctLabel: 'r² statt r³ eingesetzt (richtig: 36π cm³)',
        wrongLabels: ['Faktor 4 statt ⁴⁄₃', 'π ist zu viel', '3² ist 6'],
        hint: 'Volumen hat die Hochzahl 3!',
        explain: 'V = ⁴⁄₃ · π · 3³ = 36π cm³.',
        visual: {kind: 'solid3d', solid: 'sphere', dimensions: {r: 3, unit: 'cm'}},
        tag: 'Fehlersuche',
        archetype: 'sph-error',
        difficulty: diff,
        rng,
        forceChoice: true,
      }),
    },
  ];
}

// 11. Zusammengesetzte Körper
function zusammengesetztFactories(): ArchetypeFactory[] {
  return [
    {
      archetype: 'comp-dbl-vol',
      build: (rng, diff) => {
        const a = rangeByDiff(diff, rng, [2, 4], [3, 6], [4, 9]);
        const v = 2 * a ** 3;
        return buildRichQuestion({
          expression: `Doppelwürfel · a = ${a} cm`,
          prompt: 'Zwei gleiche Würfel werden zusammengeklebt. Berechne das Volumen V.',
          correctLabel: fmtUnit(v, 'cm³'),
          wrongLabels: numericDistractors(v, [a ** 3, 10 * a * a, 12 * a * a], 'cm³'),
          hint: 'V = 2 · a³.',
          explain: `2 · ${a ** 3} = ${v} cm³.`,
          visual: {kind: 'solid3d', solid: 'doubleCube', dimensions: {a, unit: 'cm'}},
          tag: 'Rechnen',
          archetype: 'comp-dbl-vol',
          difficulty: diff,
          rng,
          answerSpec: {kind: 'number', value: v, unit: 'cm³'},
        });
      },
    },
    {
      archetype: 'comp-dbl-surf',
      build: (rng, diff) => {
        const a = rangeByDiff(diff, rng, [2, 4], [3, 7], [5, 10]);
        const o = 10 * a * a;
        return buildRichQuestion({
          expression: `Doppelwürfel · a = ${a} cm`,
          prompt: 'Berechne die äußere Oberfläche O (OHNE innere Klebefläche!).',
          correctLabel: fmtUnit(o, 'cm²'),
          wrongLabels: numericDistractors(o, [12 * a * a, 11 * a * a, 8 * a * a], 'cm²'),
          hint: '6 + 6 − 2 verdeckte Innenflächen = 10 Quadrate!',
          explain: `10 · ${a}² = ${o} cm².`,
          visual: {kind: 'solid3d', solid: 'doubleCube', dimensions: {a, unit: 'cm'}},
          tag: 'Grafik',
          archetype: 'comp-dbl-surf',
          difficulty: diff,
          rng,
          answerSpec: {kind: 'number', value: o, unit: 'cm²'},
          preferInput: true,
        });
      },
    },
    {
      archetype: 'comp-l-vol',
      build: (rng, diff) => {
        const a = rangeByDiff(diff, rng, [2, 3], [2, 5], [3, 7]);
        const v = 3 * a ** 3;
        return buildRichQuestion({
          expression: `L-Körper (3 Würfel) · a = ${a} cm`,
          prompt: 'Berechne das Gesamtvolumen V des L-Körpers.',
          correctLabel: fmtUnit(v, 'cm³'),
          wrongLabels: numericDistractors(v, [4 * a ** 3, 2 * a ** 3, 14 * a * a], 'cm³'),
          hint: 'V = 3 · a³.',
          explain: `3 · ${a ** 3} = ${v} cm³.`,
          visual: {kind: 'solid3d', solid: 'lComposite', dimensions: {a, unit: 'cm'}},
          tag: 'Grafik',
          archetype: 'comp-l-vol',
          difficulty: diff,
          rng,
          answerSpec: {kind: 'number', value: v, unit: 'cm³'},
        });
      },
    },
    {
      archetype: 'comp-l-surf',
      build: (rng, diff) => {
        const a = rangeByDiff(diff, rng, [2, 3], [3, 5], [4, 7]);
        const o = 14 * a * a;
        return buildRichQuestion({
          expression: `L-Körper (3 Würfel) · a = ${a} cm`,
          prompt: 'Berechne die äußere Oberfläche O (18 − 4 Klebeflächen).',
          correctLabel: fmtUnit(o, 'cm²'),
          wrongLabels: numericDistractors(o, [18 * a * a, 16 * a * a, 12 * a * a], 'cm²'),
          hint: '2 Klebestellen verdecken 4 Quadrate → 14 Außenquadrate.',
          explain: `14 · ${a * a} = ${o} cm².`,
          visual: {kind: 'solid3d', solid: 'lComposite', dimensions: {a, unit: 'cm'}},
          tag: 'Rechnen',
          archetype: 'comp-l-surf',
          difficulty: diff,
          rng,
          answerSpec: {kind: 'number', value: o, unit: 'cm²'},
        });
      },
    },
    {
      archetype: 'comp-house',
      build: (rng, diff) => {
        const len = rangeByDiff(diff, rng, [6, 8], [8, 12], [10, 14]);
        const w = rng.pick([4, 6]), hw = rng.pick([3, 4]), hr = rng.pick([2, 3]);
        const vb = len * w * hw, vr = ((w * hr) / 2) * len, tot = vb + vr;
        return buildRichQuestion({
          expression: `Haus ${len}×${w} m · Wand ${hw} m · Dach ${hr} m`,
          story: `Ein Gartenhaus besteht aus Quader (${len}×${w}×${hw} m) und Satteldach-Prisma (${hr} m hoch).`,
          prompt: 'Wie groß ist der gesamte Rauminhalt?',
          correctLabel: fmtUnit(tot, 'm³'),
          wrongLabels: numericDistractors(tot, [vb + w * hr * len, vb, tot + 18], 'm³'),
          hint: 'Quader + Dreiecksprisma.',
          explain: `${vb} + ${vr} = ${tot} m³.`,
          visual: {kind: 'solid3d', solid: 'lComposite', dimensions: {a: 3, unit: 'm'}},
          tag: 'Alltag',
          archetype: 'comp-house',
          difficulty: diff,
          rng,
          answerSpec: {kind: 'number', value: tot, unit: 'm³'},
        });
      },
    },
    {
      archetype: 'comp-rev-a',
      build: (rng, diff) => {
        const a = rangeByDiff(diff, rng, [2, 4], [3, 6], [5, 9]);
        const o = 10 * a * a;
        return buildRichQuestion({
          expression: `Doppelwürfel · O = ${o} cm²`,
          prompt: 'Wie lang ist eine Würfelkante a?',
          correctLabel: fmtUnit(a, 'cm'),
          wrongLabels: numericDistractors(a, [a * a, a * 2, a + 2], 'cm'),
          hint: 'O durch 10 teilen, dann Wurzel ziehen!',
          explain: `a = √(${o} : 10) = √${a * a} = ${a} cm.`,
          visual: {kind: 'solid3d', solid: 'doubleCube', dimensions: {a, unit: 'cm', unknownDimension: 'a'}},
          tag: 'Umkehraufgabe',
          archetype: 'comp-rev-a',
          difficulty: diff,
          rng,
          answerSpec: {kind: 'number', value: a, unit: 'cm'},
          preferInput: true,
        });
      },
    },
    {
      archetype: 'comp-error',
      build: (rng, diff) => buildRichQuestion({
        expression: 'Mia: O_gesamt = O₁ + O₂',
        story: 'Mia klebt zwei Würfel zusammen und addiert zum Anstreichen einfach O₁ + O₂.',
        prompt: 'Warum kauft sie zu viel Farbe?',
        correctLabel: 'Die 2 zusammengeklebten Innenflächen sind gar nicht sichtbar',
        wrongLabels: ['Sie muss O₁ · O₂ rechnen', 'Es fehlt nur 1 Fläche', 'Sie kauft zu wenig Farbe'],
        hint: 'An die Klebenaht kommt kein Pinsel!',
        explain: 'O = O₁ + O₂ − 2 · A_Naht.',
        visual: {kind: 'solid3d', solid: 'doubleCube', dimensions: {a: 3, unit: 'cm'}},
        tag: 'Fehlersuche',
        archetype: 'comp-error',
        difficulty: diff,
        rng,
        forceChoice: true,
      }),
    },
  ];
}

// 12. Verschiedene Körper
function verschiedeneFactories(): ArchetypeFactory[] {
  return [
    quaderFactories()[2],
    zylinderFactories()[0],
    pyramideFactories()[0],
    kegelFactories()[1],
    kugelFactories()[1],
    prismaFactories()[4],
    zusammengesetztFactories()[1],
    {
      archetype: 'mix-formula',
      build: (rng, diff) => {
        const it = rng.pick([
          {f: 'V = ⅓ · π · r² · h', r: 'Kegel', w: ['Zylinder', 'Kugel', 'Pyramide']},
          {f: 'V = ⁴⁄₃ · π · r³', r: 'Kugel', w: ['Kegel', 'Zylinder', 'Kegelstumpf']},
          {f: 'O = 2 · (ab + ah + bh)', r: 'Quader', w: ['Würfel', 'Prisma', 'Pyramide']},
          {f: 'M = 2 · π · r · h', r: 'Zylinder', w: ['Kegel', 'Kugel', 'Prisma']},
        ]);
        return buildRichQuestion({
          expression: it.f,
          prompt: 'Zu welchem Körper gehört diese Formel?',
          correctLabel: it.r,
          wrongLabels: it.w,
          hint: 'Prüfe π (rund), ⅓ (Spitze) und Hochzahl.',
          explain: `${it.f} gehört zu: ${it.r}.`,
          tag: 'Konzept',
          archetype: 'mix-formula',
          difficulty: diff,
          rng,
          forceChoice: true,
        });
      },
    },
  ];
}

export function generateKoerperRound(
  item: string,
  difficulty: TaskDifficulty,
  rng: SeededRng,
  count: number,
): MathQuestion[] {
  const low = item.toLocaleLowerCase('de');
  let factories: ArchetypeFactory[];
  if (low.includes('bastelvorlage')) factories = bastelvorlageFactories();
  else if (low.includes('karel')) factories = karel3dFactories();
  else if (low.includes('erkennen')) factories = koerperErkennenFactories();
  else if (low.includes('quader')) factories = quaderFactories();
  else if (low.includes('prisma')) factories = prismaFactories();
  else if (low.includes('zylinder')) factories = zylinderFactories();
  else if (low.includes('stumpf')) factories = stumpfFactories();
  else if (low.includes('pyramide')) factories = pyramideFactories();
  else if (low.includes('kegel')) factories = kegelFactories();
  else if (low.includes('kugel')) factories = kugelFactories();
  else if (low.includes('zusammengesetzt')) factories = zusammengesetztFactories();
  else factories = verschiedeneFactories();

  return assembleDiverseRound(factories, count, rng, difficulty);
}
