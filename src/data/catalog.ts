import type {MathQuestion, MathVisualSpec, TaskDifficulty, TopicCategory} from '../types/math';
import {createRandomSeed, createRng} from '../utils/taskEngine';
import {generateKoerperRound} from './generators/koerperTasks';
import {generateFlaecheRound} from './generators/flaecheTasks';
import {generateBruchRound} from './generators/bruchTasks';
import {generateGleichungRound} from './generators/gleichungTasks';
import {generateGeneralRound} from './generators/generalTasks';

export const catalog: TopicCategory[] = [
  {
    name: 'Bruch',
    icon: '½',
    tint: 'indigo',
    baseProgress: 42,
    items: [
      'Teilbarkeit',
      'Bruchregeln',
      'Bruchteile',
      'Erweitern, Kürzen & Gleichnamigmachen',
      'Echter Bruch',
      'Gemischte Zahl',
      'Dezimalzahl',
      'Zahlen runden',
      'Textaufgaben',
    ],
  },
  {
    name: 'Fläche',
    icon: '◱',
    tint: 'emerald',
    baseProgress: 18,
    items: [
      'Umfang und Inhalt',
      'Dreieck',
      'Konstruktion',
      'Pythagoras',
      'Katheten- und Höhensatz',
      'Strahlensätze',
      'Thales',
      'Trigonometrie',
      'Viereck',
      'Vierecksarten',
      'Rechteck',
      'Parallelogramm',
      'Trapez',
      'Raute und Drachen',
      'Kreis',
      'Teilkreis',
      'Einfache Flächen',
      'Zusammengesetzte Flächen',
      'Textaufgaben',
      'Abbildung',
      'Ähnliche Figuren',
      'Formeln festigen',
      'Koordinatensystem',
      'Tangram',
      'Winkel',
    ],
  },
  {
    name: 'Funktion',
    icon: 'ƒ',
    tint: 'terracotta',
    baseProgress: 0,
    items: ['Lineare Funktion', 'Lineare Gleichungssysteme', 'Quadratische Funktion'],
  },
  {
    name: 'Gleichung',
    icon: '≍',
    tint: 'slate',
    baseProgress: 0,
    items: [
      'Terme aufstellen',
      'Terme berechnen',
      'Terme vereinfachen',
      'Gleichung mit einer Unbekannten',
      'Formeln umstellen',
      'Binomische Formeln',
      'Quadratische Gleichung',
    ],
  },
  {
    name: 'Größen',
    icon: '↔',
    tint: 'emerald',
    baseProgress: 0,
    items: ['Größen umrechnen', 'Gemischte Größen addieren', 'Gemischte Größen subtrahieren'],
  },
  {
    name: 'Körper',
    icon: '⬡',
    tint: 'indigo',
    baseProgress: 0,
    items: [
      'Bastelvorlage',
      'Karel 3D',
      'Körper erkennen',
      'Oberflächeninhalt: Würfel & Quader',
      'Quader',
      'Prisma',
      'Zylinder',
      'Pyramide',
      'Kegel',
      'Pyramiden- und Kegelstumpf',
      'Kugel',
      'Verschiedene Körper',
      'Zusammengesetzte Körper',
    ],
  },
  {
    name: 'Kopfrechnen',
    icon: '＋',
    tint: 'terracotta',
    baseProgress: 55,
    items: ['2er- bis 20er-Reihe', 'Addieren', 'Subtrahieren', 'Multiplizieren', 'Dividieren', 'Knobeleien'],
  },
  {
    name: 'Potenz',
    icon: 'xⁿ',
    tint: 'slate',
    baseProgress: 0,
    items: [
      'Potenzen',
      '10er-Potenz',
      'Wurzel',
      'Rechnen mit Potenzen',
      'Exponentielles Wachstum',
      'Logarithmus',
    ],
  },
  {
    name: 'Prozent',
    icon: '%',
    tint: 'emerald',
    baseProgress: 0,
    items: [
      'Anschauung',
      'Bruch und Prozent',
      'Dreisatz-Formel',
      'Prozentwert',
      'Prozentsatz',
      'Grundwert (erhöht / vermindert)',
      'PW · PS · GW',
      'Textaufgaben',
    ],
  },
  {
    name: 'Rationale Zahlen',
    icon: '±',
    tint: 'indigo',
    baseProgress: 0,
    items: ['Rationale Zahlen'],
  },
  {
    name: 'Schriftliches Rechnen',
    icon: '≡',
    tint: 'slate',
    baseProgress: 0,
    items: ['Schriftliches Rechnen'],
  },
  {
    name: 'Wahrscheinlichkeit',
    icon: '◌',
    tint: 'terracotta',
    baseProgress: 0,
    items: [
      'Kombinieren',
      'Relative Häufigkeit und Boxplot',
      'Einstufige Zufallsversuche',
      'Mehrstufige Zufallsversuche',
      'Erwartungswert',
    ],
  },
  {
    name: 'Zins',
    icon: '€',
    tint: 'emerald',
    baseProgress: 0,
    items: ['Jahreszins', 'Monats- und Tageszins', 'Zinseszins'],
  },
  {
    name: 'Zuordnung',
    icon: '⇄',
    tint: 'indigo',
    baseProgress: 0,
    items: ['Einführung', 'Proportional', 'Umgekehrt proportional', 'Gemischt'],
  },
  {
    name: 'Prüfungsgrundlagen',
    icon: '✎',
    tint: 'slate',
    baseProgress: 0,
    items: ['Hauptschulabschluss (BW)', 'Werkrealschulabschluss (BW)', 'Teamquiz'],
  },
  {
    name: 'Formelsammlung',
    icon: '∑',
    tint: 'terracotta',
    baseProgress: 0,
    items: ['Wichtige Formeln'],
  },
  {
    name: 'Rechner',
    icon: '⌗',
    tint: 'emerald',
    baseProgress: 0,
    items: ['Rechenzeile'],
  },
];

export function slug(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function fmtMoney(value: number): string {
  return `${Number(value.toFixed(2)).toString().replace('.', ',')} €`;
}

function buildQuestion(
  expression: string,
  prompt: string,
  answer: string | number,
  wrong: (string | number)[],
  hint: string,
  explain: string,
  index: number,
  visual?: MathVisualSpec,
): MathQuestion {
  const options = [String(answer), ...wrong.map(String)];
  const shift = index % 3;
  const answers = options.slice(shift).concat(options.slice(0, shift));
  return {
    expression,
    prompt,
    answers,
    correct: (3 - shift) % 3,
    hint,
    explain,
    visual,
  };
}

function numericQuestion(
  expression: string,
  value: number,
  unit: string,
  hint: string,
  explain: string,
  index: number,
  step = 1,
  visual?: MathVisualSpec,
): MathQuestion {
  const fmt = (n: number) =>
    `${Number.isInteger(n) ? n : Number(n.toFixed(2)).toString().replace('.', ',')}${unit}`;
  const wrong = [value + step, value - step];
  if (wrong[0] === value || wrong[1] === value || wrong[0] === wrong[1]) {
    wrong[1] = value + 2 * step;
  }
  return buildQuestion(
    expression,
    'Wähle das richtige Ergebnis.',
    fmt(value),
    wrong.map(fmt),
    hint,
    explain,
    index,
    visual,
  );
}

function generateLinearFunctionQuestion(i: number): MathQuestion {
  const signed = (value: number) => (value < 0 ? ` − ${Math.abs(value)}` : ` + ${value}`);
  if (i === 0) {
    return buildQuestion(
      'Eine Funktion ordnet jedem x-Wert ...',
      'Welche Aussage vervollständigt die Definition?',
      'genau einen y-Wert zu',
      ['mehrere y-Werte zu', 'immer denselben x-Wert zu'],
      'Zu jedem Eingabewert gehört genau ein Ausgabewert.',
      'Eine Funktion ordnet jedem x-Wert genau einen y-Wert zu.',
      i,
    );
  }
  if (i === 1) {
    return buildQuestion(
      'Wertetabelle: x = 0, 1, 2; y = 0, 3, 6',
      'Welche proportionale Funktionsgleichung passt?',
      'y = 3x',
      ['y = x + 3', 'y = 6x'],
      'Bei einer proportionalen Funktion ist y immer das gleiche Vielfache von x.',
      'Für alle Werte gilt y = 3 · x, also y = 3x.',
      i,
    );
  }
  if (i === 2) {
    return buildQuestion(
      'In einem Schaubild liegen zwei verschiedene y-Werte auf derselben senkrechten Linie.',
      'Ist das Schaubild eine Funktion?',
      'Nein',
      ['Ja', 'Nur bei x = 0'],
      'Ein x-Wert darf nicht mehreren y-Werten zugeordnet sein.',
      'Hier gehört einem x-Wert mehr als ein y-Wert; damit ist es keine Funktion.',
      i,
    );
  }
  if (i < 15) {
    const m = 2 + (i % 4);
    const b = (i % 3) - 1;
    const x = 2 + (i % 5);
    const y = m * x + b;
    if (i % 3 === 0) {
      return numericQuestion(
        `y = ${m}x${signed(b)}, x = ${x}`,
        y,
        '',
        'Setze x ein und berechne zuerst die Multiplikation.',
        `${m} · ${x}${signed(b)} = ${y}.`,
        i,
        3,
      );
    }
    if (i % 3 === 1) {
      return numericQuestion(
        `Eine Gerade geht durch (0|${b}) und (2|${2 * m + b}). Steigung m = ?`,
        m,
        '',
        'Bei zwei Punkten berechnest du m = Δy / Δx.',
        `(${2 * m + b} − ${b}) ÷ 2 = ${m}.`,
        i,
        2,
      );
    }
    const pointY = i % 2 === 0 ? y : y + 1;
    return buildQuestion(
      `y = ${m}x${signed(b)}; Punkt P(${x}|${pointY})`,
      'Liegt P auf der Geraden?',
      i % 2 === 0 ? 'Ja' : 'Nein',
      [i % 2 === 0 ? 'Nein' : 'Ja', 'Das lässt sich nicht bestimmen'],
      'Setze die x-Koordinate ein und vergleiche das Ergebnis mit der y-Koordinate.',
      `Bei x = ${x} ergibt die Funktion y = ${y}; der Punkt hat y = ${pointY}, also ${
        i % 2 === 0 ? 'liegt er' : 'liegt er nicht'
      } auf der Geraden.`,
      i,
    );
  }
  if (i < 28) {
    const k = i - 14;
    const x = 2 + (i % 6);
    const y = k * x;
    if (i % 2 === 0) {
      return numericQuestion(
        `Proportionale Funktion y = ${k}x. Berechne y für x = ${x}.`,
        y,
        '',
        'Multipliziere x mit dem Proportionalitätsfaktor.',
        `${k} · ${x} = ${y}.`,
        i,
        k,
      );
    }
    return numericQuestion(
      `Bei einer proportionalen Zuordnung gilt x = ${x} und y = ${y}. Faktor k = ?`,
      k,
      '',
      'Teile y durch x.',
      `${y} ÷ ${x} = ${k}.`,
      i,
      2,
    );
  }
  if (i < 51) {
    const m = 1 + (i % 7);
    const b = (i % 9) - 4;
    const x = 1 + (i % 6);
    const y = m * x + b;
    if (i % 3 === 0) {
      return numericQuestion(
        `y = ${m}x${signed(b)}. Berechne y für x = ${x}.`,
        y,
        '',
        'Setze x ein und beachte das Vorzeichen des Achsenabschnitts.',
        `${m} · ${x}${signed(b)} = ${y}.`,
        i,
        3,
      );
    }
    if (i % 3 === 1) {
      return numericQuestion(
        `Eine Gerade hat m = ${m} und geht durch P(${x}|${y}). Achsenabschnitt b = ?`,
        b,
        '',
        'Setze den Punkt in y = mx + b ein und löse nach b auf.',
        `b = ${y} − ${m} · ${x} = ${b}.`,
        i,
        2,
      );
    }
    return buildQuestion(
      `Gerade mit Steigung ${m} durch (0|${b})`,
      'Welche Funktionsgleichung passt?',
      `y = ${m}x${signed(b)}`,
      [`y = ${m + 1}x${signed(b)}`, `y = ${m}x${signed(b + 1)}`],
      'In y = mx + b steht m für die Steigung und b für den y-Achsenabschnitt.',
      `Die Steigung ist ${m} und der Achsenabschnitt ${b}; daher y = ${m}x${signed(b)}.`,
      i,
    );
  }
  const m = i - 47;
  const b = i - 51;
  const y2 = 2 * m + b;
  return buildQuestion(
    `Eine Gerade geht durch A(0|${b}) und B(2|${y2}).`,
    'Welche Gleichung beschreibt die Gerade?',
    `y = ${m}x${signed(b)}`,
    [`y = ${m + 1}x${signed(b)}`, `y = ${m}x${signed(b + 1)}`],
    'Lies b am Punkt mit x = 0 ab und berechne m = Δy / Δx.',
    `b = ${b}; m = (${y2} − ${b}) ÷ 2 = ${m}. Also y = ${m}x${signed(b)}.`,
    i,
  );
}

function generateFormulaRearrangement(i: number): MathQuestion {
  const round = 1 + Math.floor(i / 6);
  const k = round + 1;
  const forms = [
    [
      `s = ${k} · v · t; löse nach v auf.`,
      `v = s/(${k}t)`,
      `v = s·${k}t`,
      `v = ${k}s/t`,
      'Teile durch k und t.',
      `Aus s = ${k} · v · t folgt v = s/(${k}t).`,
    ],
    [
      `A = ${k} · a · b; löse nach b auf.`,
      `b = A/(${k}a)`,
      `b = A·${k}a`,
      `b = ${k}A/a`,
      'Teile beide Seiten durch k · a.',
      `Aus A = ${k} · a · b folgt b = A/(${k}a).`,
    ],
    [
      `U = ${k}a + ${k}b; löse nach a auf.`,
      `a = U/${k} − b`,
      `a = U − ${k}b`,
      `a = (U + ${k}b)/${k}`,
      'Ziehe k · b ab und teile durch k.',
      `U = ${k}a + ${k}b; daher a = U/${k} − b.`,
    ],
    [
      `V = ${k} · G · h; löse nach h auf.`,
      `h = V/(${k}G)`,
      `h = V·${k}G`,
      `h = ${k}V/G`,
      'Teile beide Seiten durch k · G.',
      `Aus V = ${k} · G · h folgt h = V/(${k}G).`,
    ],
    [
      `p = W/G · ${100 / k}; löse nach W auf.`,
      `W = p·G·${k}/100`,
      `W = p·G·100/${k}`,
      `W = G/(p·${k})`,
      'Multipliziere mit G und teile durch 100/k.',
      `W = p · G · ${k}/100.`,
    ],
    [
      `v = ${k}s/t; löse nach t auf.`,
      `t = ${k}s/v`,
      `t = v/(${k}s)`,
      `t = ${k}v/s`,
      'Multipliziere mit t und teile durch v.',
      `Aus v = ${k}s/t folgt t = ${k}s/v.`,
    ],
  ][i % 6];
  return buildQuestion(forms[0], 'Welche Umstellung ist richtig?', forms[1], [forms[2], forms[3]], forms[4], forms[5], i);
}

export function generateTopicQuestion(category: string, item: string, i: number): MathQuestion {
  const n = i + 1;
  if (category === 'Prüfungsgrundlagen') {
    const mixed = ['Bruch', 'Fläche', 'Prozent', 'Kopfrechnen', 'Gleichung', 'Wahrscheinlichkeit'];
    const subItems = [
      'Bruchregeln',
      'Rechteck',
      'Prozentwert',
      'Addieren',
      'Terme berechnen',
      'Einstufige Zufallsversuche',
    ];
    return generateTopicQuestion(mixed[i % mixed.length], subItems[i % subItems.length], i);
  }
  if (category === 'Bruch') {
    if (item === 'Bruchregeln') {
      const rules: [string, string, string, string, string, string, MathVisualSpec?][] = [
        [
          'Im Bruch 5/8',
          '5 ist der Zähler und 8 der Nenner',
          '8 ist der Zähler und 5 der Nenner',
          '5 und 8 sind beide Nenner',
          'Der Zähler steht oberhalb des Bruchstrichs, der Nenner darunter.',
          'In 5/8 steht 5 oben als Zähler und 8 unten als Nenner.',
          {kind: 'fraction', numerator: 5, denominator: 8, label: '5/8'},
        ],
        [
          '18/24 gekürzt',
          '3/4',
          '6/8',
          '9/12',
          'Teile Zähler und Nenner durch ihren größten gemeinsamen Teiler 6.',
          '18 ÷ 6 = 3 und 24 ÷ 6 = 4, also 18/24 = 3/4.',
          {kind: 'fraction', numerator: 3, denominator: 4, label: '18/24 = 3/4'},
        ],
        [
          '2/3 erweitert mit 5',
          '10/15',
          '7/8',
          '10/3',
          'Multipliziere Zähler und Nenner mit 5.',
          '2/3 = (2 · 5)/(3 · 5) = 10/15.',
          {kind: 'fraction', numerator: 2, denominator: 3, label: '2/3'},
        ],
        [
          '1/4 und 1/6 gleichnamig',
          '3/12 und 2/12',
          '1/12 und 1/12',
          '4/10 und 6/10',
          'Der kleinste gemeinsame Nenner von 4 und 6 ist 12.',
          '1/4 = 3/12 und 1/6 = 2/12.',
          {
            kind: 'fraction',
            numerator: 1,
            denominator: 4,
            secondNumerator: 1,
            secondDenominator: 6,
            label: '1/4 & 1/6',
          },
        ],
        [
          '1/4 + 1/6',
          '5/12',
          '2/10',
          '2/12',
          'Erweitere auf Zwölftel und addiere dann die Zähler.',
          '1/4 + 1/6 = 3/12 + 2/12 = 5/12.',
          {
            kind: 'fraction',
            numerator: 1,
            denominator: 4,
            secondNumerator: 1,
            secondDenominator: 6,
            label: '1/4 + 1/6',
          },
        ],
        [
          '2/3 · 3/5',
          '2/5',
          '6/8',
          '5/15',
          'Multipliziere Zähler mit Zähler und Nenner mit Nenner; kürze danach.',
          '2/3 · 3/5 = 6/15 = 2/5.',
          {
            kind: 'fraction',
            numerator: 2,
            denominator: 3,
            secondNumerator: 3,
            secondDenominator: 5,
            label: '2/3 · 3/5',
          },
        ],
        [
          '1/3 : 2/5',
          '5/6',
          '2/15',
          '3/10',
          'Multipliziere mit dem Kehrwert des zweiten Bruchs.',
          '1/3 : 2/5 = 1/3 · 5/2 = 5/6.',
          {
            kind: 'fraction',
            numerator: 1,
            denominator: 3,
            secondNumerator: 2,
            secondDenominator: 5,
            label: '1/3 : 2/5',
          },
        ],
      ];
      const r = rules[i % 7];
      return buildQuestion(r[0], 'Wähle die passende Lösung.', r[1], [r[2], r[3]], r[4], r[5], i, r[6]);
    }
    if (item.includes('Teilbarkeit')) {
      const divisor = [2, 3, 5, 10, 4, 9][i % 6];
      const yes = [true, false, true, false, true, false][i % 6];
      const value = yes ? divisor * (12 + i) : divisor * (11 + i) + 1;
      return buildQuestion(
        `${value} ist durch ${divisor} teilbar.`,
        'Stimmt die Aussage?',
        yes ? 'Ja' : 'Nein',
        [yes ? 'Nein' : 'Ja', 'Nur manchmal'],
        'Prüfe die letzte Ziffer oder bilde die Quersumme – je nachdem, welche Teilbarkeitsregel passt.',
        `${value} ${yes ? 'ist' : 'ist nicht'} durch ${divisor} teilbar.`,
        i,
      );
    }
    if (item.includes('Bruchteile') || item.includes('Textaufgaben')) {
      const denominator = [2, 3, 4, 5, 6, 8][i % 6];
      const numerator = i % 2 ? 2 : 1;
      const amount = denominator * (6 + i);
      const value = (amount / denominator) * numerator;
      return numericQuestion(
        `${numerator}/${denominator} von ${amount}`,
        value,
        '',
        `Teile ${amount} zuerst durch den Nenner ${denominator}. Multipliziere danach mit ${numerator}.`,
        `${amount} ÷ ${denominator} · ${numerator} = ${value}.`,
        i,
        2,
        {kind: 'fraction', numerator, denominator, label: `${numerator}/${denominator} von ${amount}`},
      );
    }
    if (item.includes('Erweitern') || item.includes('Kürzen')) {
      const a = i + 1;
      const b = i + 2;
      const factor = i + 2;
      if (i % 3 === 2) {
        const pairs = [
          ['1/4 und 1/6', '3/12 und 2/12', '5/24 und 4/24', 1, 4, 1, 6],
          ['2/5 und 1/10', '4/10 und 1/10', '2/10 und 1/10', 2, 5, 1, 10],
        ][Math.floor(i / 3) % 2] as [string, string, string, number, number, number, number];
        return buildQuestion(
          pairs[0],
          'Welche gleichnamigen Brüche sind gleichwertig?',
          pairs[1],
          [pairs[2], '2/15 und 1/10'],
          'Bringe beide Brüche auf denselben Nenner, ohne ihren Wert zu ändern.',
          `${pairs[0]} gleichnamig gemacht ergibt ${pairs[1]}.`,
          i,
          {
            kind: 'fraction',
            numerator: pairs[3],
            denominator: pairs[4],
            secondNumerator: pairs[5],
            secondDenominator: pairs[6],
          },
        );
      }
      if (i % 2 === 1) {
        return buildQuestion(
          `${a * factor}/${b * factor} kürzen mit ${factor}`,
          'Welcher Bruch ist gleichwertig?',
          `${a}/${b}`,
          [`${a}/${b * factor}`, `${a * factor}/${b}`],
          'Teile Zähler und Nenner durch dieselbe Zahl.',
          `${a * factor}/${b * factor} = ${a}/${b}.`,
          i,
          {kind: 'fraction', numerator: a, denominator: b, label: `${a * factor}/${b * factor}`},
        );
      }
      return buildQuestion(
        `${a}/${b} erweitern mit ${factor}`,
        'Welcher Bruch ist gleichwertig?',
        `${a * factor}/${b * factor}`,
        [`${a + factor}/${b + factor}`, `${a * factor}/${b}`],
        'Multipliziere Zähler und Nenner mit derselben Zahl.',
        `${a}/${b} = ${a * factor}/${b * factor}.`,
        i,
        {kind: 'fraction', numerator: a, denominator: b, label: `${a}/${b}`},
      );
    }
    if (item.includes('Echter Bruch')) {
      const a = i + 2;
      const b = i + 5;
      return buildQuestion(
        'Welcher Bruch ist echt?',
        'Bei einem echten Bruch ist der Zähler kleiner als der Nenner.',
        `${a}/${b}`,
        [`${b}/${a}`, `${b + 1}/${b}`],
        'Vergleiche bei jedem Bruch Zähler und Nenner.',
        `Bei ${a}/${b} ist der Zähler kleiner als der Nenner.`,
        i,
        {kind: 'fraction', numerator: a, denominator: b, label: 'Zähler < Nenner'},
      );
    }
    if (item.includes('Gemischte Zahl')) {
      const whole = i + 1;
      const numerator = 1 + (i % 3);
      const denominator = 4;
      const value = whole * denominator + numerator;
      return buildQuestion(
        `${whole} ${numerator}/${denominator}`,
        'Wandle in einen unechten Bruch um.',
        `${value}/${denominator}`,
        [`${value - 1}/${denominator}`, `${whole + numerator}/${denominator}`],
        'Multipliziere die ganze Zahl mit dem Nenner und addiere den Zähler.',
        `${whole} · ${denominator} + ${numerator} = ${value}; der Nenner bleibt ${denominator}.`,
        i,
        {kind: 'fraction', numerator, denominator, label: `${whole} Ganze + ${numerator}/${denominator}`},
      );
    }
    if (item.includes('Dezimalzahl')) {
      const pairs = [
        ['0,5', '1/2', '2/5', '3/5', 1, 2],
        ['0,25', '1/4', '1/2', '3/4', 1, 4],
        ['0,75', '3/4', '2/3', '4/5', 3, 4],
        ['0,2', '1/5', '1/2', '2/5', 1, 5],
        ['0,4', '2/5', '1/4', '3/5', 2, 5],
        ['0,125', '1/8', '1/4', '1/5', 1, 8],
      ][i % 6] as [string, string, string, string, number, number];
      return buildQuestion(
        `${pairs[0]} als Bruch`,
        'Welche Darstellung ist gleichwertig?',
        pairs[1],
        [pairs[2], pairs[3]],
        'Schreibe die Dezimalzahl als Bruch mit 10, 100 oder 1 000 im Nenner und kürze.',
        `${pairs[0]} entspricht ${pairs[1]}.`,
        i,
        {kind: 'fraction', numerator: pairs[4], denominator: pairs[5], label: pairs[0]},
      );
    }
    if (item.includes('runden')) {
      const value = [3.46, 7.84, 12.25, 0.96, 15.05, 4.74][i % 6];
      const rounded = Math.round(value * 10) / 10;
      return numericQuestion(
        `${value.toString().replace('.', ',')} auf Zehntel gerundet`,
        rounded,
        '',
        'Sieh dir die Hundertstelstelle an: Ab 5 wird die Zehntelstelle aufgerundet.',
        `${value.toString().replace('.', ',')} wird auf ${rounded.toString().replace('.', ',')} gerundet.`,
        i,
        0.1,
      );
    }
    const d = [4, 5, 6, 8, 10, 12][i % 6];
    const a = 3 + (i % 3);
    const b = 1 + (i % 2);
    const subtract = i % 2 === 1;
    const result = subtract ? a - b : a + b;
    const op = subtract ? '−' : '+';
    return buildQuestion(
      `${a}/${d} ${op} ${b}/${d}`,
      'Berechne und kürze, wenn möglich.',
      `${result}/${d}`,
      [`${result + 1}/${d}`, `${Math.max(1, result - 1)}/${d}`],
      'Die Nenner sind gleich. Rechne deshalb mit den Zählern.',
      `${a}/${d} ${op} ${b}/${d} = ${result}/${d}.`,
      i,
      {kind: 'fraction', numerator: a, denominator: d, secondNumerator: b, secondDenominator: d},
    );
  }
  if (category === 'Fläche') {
    if (item.includes('Vierecksarten')) {
      const types = [
        [
          'Quadrat',
          'vier gleich lange Seiten und vier rechte Winkel',
          'zwei parallele Seiten',
          'vier verschieden lange Seiten',
        ],
        [
          'Rechteck',
          'vier rechte Winkel; gegenüberliegende Seiten sind gleich lang',
          'alle vier Seiten sind gleich lang',
          'keine parallelen Seiten',
        ],
        ['Raute', 'vier gleich lange Seiten', 'genau drei rechte Winkel', 'nur ein Paar paralleler Seiten'],
        [
          'Parallelogramm',
          'gegenüberliegende Seiten sind parallel',
          'alle Winkel sind immer 90°',
          'alle Seiten sind immer gleich lang',
        ],
        [
          'Trapez',
          'mindestens ein Paar gegenüberliegender Seiten ist parallel',
          'alle vier Seiten sind gleich lang',
          'zwei Paare gleich langer Diagonalen',
        ],
        [
          'Drachenviereck',
          'zwei Paare gleich langer benachbarter Seiten',
          'vier gleich große Winkel',
          'genau ein Paar paralleler Seiten',
        ],
      ][i % 6];
      return buildQuestion(
        types[0],
        'Welche Eigenschaft passt?',
        types[1],
        [types[2], types[3]],
        'Vergleiche Seitenlängen, Winkel und parallele Seiten.',
        `${types[0]}: ${types[1]}.`,
        i,
      );
    }
    if (item.includes('Pythagoras')) {
      const scale = 1 + 7 * Math.floor(i / 6);
      const triples = [
        [3, 4, 5],
        [5, 12, 13],
        [6, 8, 10],
        [8, 15, 17],
        [9, 12, 15],
        [7, 24, 25],
      ][i % 6].map((value) => value * scale);
      return numericQuestion(
        `a = ${triples[0]} cm, b = ${triples[1]} cm. Finde c.`,
        triples[2],
        ' cm',
        'Verwende a² + b² = c² und ziehe am Ende die Wurzel.',
        `${triples[0]}² + ${triples[1]}² = ${triples[2]}², also ist c = ${triples[2]} cm.`,
        i,
        2,
        {
          kind: 'rightTriangle',
          aLabel: `${triples[0]} cm`,
          bLabel: `${triples[1]} cm`,
          cLabel: 'c = ?',
          highlight: 'c',
        },
      );
    }
    if (item.includes('Trigonometrie')) {
      const vals = [
        ['sin 30°', '0,5', '0,5', '√3/2', '1'],
        ['cos 60°', '0,5', '0,5', '√3/2', '1'],
        ['tan 45°', '1', '1', '0,5', '√3'],
        ['sin 90°', '1', '1', '0', '0,5'],
        ['cos 0°', '1', '1', '0', '0,5'],
        ['tan 30°', '√3/3', '√3/3', '0,5', '1'],
      ][i % 6];
      return buildQuestion(
        vals[0],
        'Welcher Wert ist richtig?',
        vals[1],
        [vals[3], vals[4]],
        'Nutze die bekannten trigonometrischen Werte der besonderen Winkel.',
        `${vals[0]} = ${vals[1]}.`,
        i,
        {kind: 'rightTriangle', aLabel: 'Gegenkathete', bLabel: 'Ankathete', cLabel: 'Hypotenuse'},
      );
    }
    if (item.includes('Thales')) {
      const a = 20 + 5 * i;
      const b = 90 - a;
      return numericQuestion(
        `Thaleskreis: ∠A = ${a}°, ∠C = 90°. ∠B = ?`,
        b,
        '°',
        'Der Winkel im Halbkreis ist 90°. Die beiden übrigen Winkel ergänzen sich zu 90°.',
        `${a}° + ${b}° = 90°, also ∠B = ${b}°.`,
        i,
        5,
        {kind: 'rightTriangle', aLabel: `α = ${a}°`, bLabel: 'β = ?', cLabel: 'γ = 90°'},
      );
    }
    if (item.includes('Konstruktion')) {
      const methods = [
        ['Gegeben sind alle drei Seitenlängen a, b und c.', 'SSS', 'SWS', 'WSW'],
        ['Gegeben sind zwei Seiten und der eingeschlossene Winkel.', 'SWS', 'SSS', 'WSW'],
        ['Gegeben sind eine Seite und die beiden anliegenden Winkel.', 'WSW', 'SSS', 'SWS'],
        [
          'Gegeben sind zwei Seiten und ein nicht eingeschlossener Winkel gegenüber der längeren Seite.',
          'SsW',
          'WSW',
          'SSS',
        ],
        ['Gegeben sind Hypotenuse und eine Kathete eines rechtwinkligen Dreiecks.', 'RHS', 'SSS', 'SWS'],
        ['Gegeben sind ein Winkel, die gegenüberliegende Seite und ein weiterer Winkel.', 'SWW', 'SSS', 'SWS'],
      ][i % 6];
      return buildQuestion(
        methods[0],
        'Mit welchem Satz lässt sich das Dreieck konstruieren?',
        methods[1],
        [methods[2], methods[3]],
        'Ordne Seiten (S) und Winkel (W) in der gegebenen Reihenfolge zu.',
        `${methods[0]} Das passende Kriterium ist ${methods[1]}.`,
        i,
      );
    }
    if (item.includes('Winkel')) {
      const a = 35 + i * 5;
      const b = 55 + i * 3;
      const c = 180 - a - b;
      return numericQuestion(
        `Dreieck: α = ${a}°, β = ${b}°. γ = ?`,
        c,
        '°',
        'Die Winkelsumme im Dreieck beträgt 180°.',
        `${a}° + ${b}° + ${c}° = 180°.`,
        i,
        10,
        {kind: 'triangle', baseLabel: `α = ${a}°`, heightLabel: `β = ${b}°`},
      );
    }
    if (item.includes('Dreieck')) {
      const base = i + 4;
      const height = i + 3;
      return numericQuestion(
        `Dreieck: g = ${base} cm, h = ${height} cm`,
        (base * height) / 2,
        ' cm²',
        'Die Dreiecksfläche ist Grundseite mal Höhe geteilt durch 2.',
        `${base} · ${height} ÷ 2 = ${(base * height) / 2} cm².`,
        i,
        3,
        {kind: 'triangle', baseLabel: `${base} cm`, heightLabel: `${height} cm`},
      );
    }
    if (item.includes('Strahlensätze')) {
      const a = 2 + i;
      const b = 4 + 2 * i;
      const c = 6 + 3 * i;
      const x = (a * c) / b;
      return numericQuestion(
        `${a}/${b} = x/${c}`,
        x,
        '',
        'Stelle die Verhältnisgleichung über Kreuz um.',
        `x = ${a} · ${c} ÷ ${b} = ${x}.`,
        i,
        1,
      );
    }
    if (item.includes('Katheten') || item.includes('Höhensatz')) {
      const vals = [
        [4, 9],
        [9, 16],
        [16, 25],
        [25, 36],
        [36, 49],
        [49, 64],
      ][i % 6];
      const value = Math.sqrt(vals[0] * vals[1]);
      return numericQuestion(
        `p = ${vals[0]} cm, q = ${vals[1]} cm. h = ?`,
        value,
        ' cm',
        'Beim Höhensatz gilt h² = p · q.',
        `h² = ${vals[0]} · ${vals[1]} = ${value * value}; daher h = ${value} cm.`,
        i,
        2,
        {kind: 'rightTriangle', aLabel: `p = ${vals[0]} cm`, bLabel: `q = ${vals[1]} cm`, cLabel: 'h = ?', highlight: 'h'},
      );
    }
    if (item.includes('Kreis') || item.includes('Teilkreis')) {
      const r = i + 2;
      const coeff = item.includes('Teilkreis') ? (r * r) / 2 : 2 * r;
      const unit = item.includes('Teilkreis') ? ' cm²' : ' cm';
      return buildQuestion(
        `${item.includes('Teilkreis') ? 'Halbkreisfläche' : 'Kreisumfang'}, r = ${r} cm`,
        'Gib das Ergebnis mit π an.',
        `${coeff}π${unit}`,
        [`${coeff + 1}π${unit}`, `${Math.max(1, coeff - 1)}π${unit}`],
        item.includes('Teilkreis') ? 'Für die Halbkreisfläche gilt A = πr² / 2.' : 'Für den Umfang gilt U = 2πr.',
        item.includes('Teilkreis') ? `A = π · ${r}² / 2 = ${coeff}π cm².` : `U = 2π · ${r} = ${coeff}π cm.`,
        i,
        {kind: 'circle', radiusLabel: `${r} cm`, mode: item.includes('Teilkreis') ? 'semi' : 'full'},
      );
    }
    if (item.includes('Raute') || item.includes('Drachen')) {
      const d1 = 4 + 2 * i;
      const d2 = 6 + 2 * i;
      return numericQuestion(
        `Raute: Diagonalen ${d1} cm und ${d2} cm`,
        (d1 * d2) / 2,
        ' cm²',
        'Die Fläche einer Raute ist das halbe Produkt ihrer Diagonalen.',
        `${d1} · ${d2} ÷ 2 = ${(d1 * d2) / 2} cm².`,
        i,
        4,
        {kind: 'rhombus', d1Label: `${d1} cm`, d2Label: `${d2} cm`},
      );
    }
    if (item.includes('Viereck')) {
      const a = 70 + 2 * i;
      const b = 85 + i;
      const c = 95 - i;
      const d = 360 - a - b - c;
      return numericQuestion(
        `Viereck: α = ${a}°, β = ${b}°, γ = ${c}°. δ = ?`,
        d,
        '°',
        'Die Innenwinkel eines Vierecks ergeben zusammen 360°.',
        `${a}° + ${b}° + ${c}° + ${d}° = 360°.`,
        i,
        10,
      );
    }
    if (item.includes('Abbildung') || item.includes('Ähnliche')) {
      const side = i + 2;
      const scale = 2 + (i % 3);
      return numericQuestion(
        `Strecke ${side} cm, Maßstab ${scale}:1`,
        side * scale,
        ' cm',
        'Bei einer Vergrößerung multiplizierst du die Länge mit dem Maßstabsfaktor.',
        `${side} · ${scale} = ${side * scale} cm.`,
        i,
        2,
      );
    }
    if (item.includes('Tangram')) {
      const square = i + 2;
      const pieces = i + 3;
      return numericQuestion(
        `Quadratseite ${square} cm, in ${pieces} Teile zerlegt`,
        square * square,
        ' cm²',
        'Beim Zerlegen bleibt die Gesamtfläche gleich.',
        `Die Gesamtfläche ist ${square} · ${square} = ${square * square} cm².`,
        i,
        2,
        {kind: 'rectangle', widthLabel: `${square} cm`, heightLabel: `${square} cm`},
      );
    }
    if (item.includes('Zusammengesetzte Flächen')) {
      const a = i + 2;
      const b = i + 3;
      const c = i + 1;
      const d = i + 4;
      const area = a * b + c * d;
      return numericQuestion(
        `Zwei Rechtecke: ${a}×${b} cm und ${c}×${d} cm`,
        area,
        ' cm²',
        'Berechne beide Teilflächen und addiere sie.',
        `${a}·${b} + ${c}·${d} = ${area} cm².`,
        i,
        4,
      );
    }
    if (item.includes('Formeln festigen')) {
      const formulae = [
        ['Dreiecksfläche', 'A = g·h/2', 'A = g+h', 'A = 2g+h'],
        ['Kreisumfang', 'U = 2πr', 'U = πr²', 'U = πd²'],
        ['Rechteckfläche', 'A = a·b', 'A = 2(a+b)', 'A = a+b'],
        ['Pythagoras', 'a²+b²=c²', 'a+b=c', '2a+2b=c²'],
        ['Trapezfläche', 'A = (a+c)·h/2', 'A = a·c·h', 'A = (a+c)/h'],
        ['Raute', 'A = e·f/2', 'A = e+f', 'A = 2e·f'],
      ][i % 6];
      return buildQuestion(
        formulae[0],
        'Welche Formel passt?',
        formulae[1],
        [formulae[2], formulae[3]],
        'Achte darauf, welche Größen multipliziert oder halbiert werden.',
        `${formulae[0]}: ${formulae[1]}.`,
        i,
      );
    }
    if (item.includes('Koordinaten')) {
      const px = i + 2;
      const py = -i - 1;
      return buildQuestion(
        `Punkt P(${px}|${py})`,
        'In welchem Quadranten liegt P?',
        'IV',
        ['I', 'II'],
        'x ist positiv und y ist negativ.',
        'Positive x- und negative y-Werte liegen im IV. Quadranten.',
        i,
        {kind: 'coordinate', x: px, y: py, label: `P(${px}|${py})`},
      );
    }
    if (item.includes('Parallelogramm')) {
      const a = i + 4;
      const h = i + 3;
      return numericQuestion(
        `Parallelogramm: g = ${a} cm, h = ${h} cm`,
        a * h,
        ' cm²',
        'Die Fläche ist Grundseite mal zugehörige Höhe.',
        `${a} · ${h} = ${a * h} cm².`,
        i,
        3,
        {kind: 'parallelogram', baseLabel: `${a} cm`, heightLabel: `${h} cm`},
      );
    }
    if (item.includes('Trapez')) {
      const a = 4 + i;
      const c = 6 + i;
      const h = 3 + i;
      return numericQuestion(
        `Trapez: a = ${a}, c = ${c}, h = ${h} cm`,
        ((a + c) * h) / 2,
        ' cm²',
        'Nutze A = (a + c) · h / 2.',
        `(${a} + ${c}) · ${h} ÷ 2 = ${((a + c) * h) / 2} cm².`,
        i,
        2,
        {kind: 'trapezoid', aLabel: `${a} cm`, cLabel: `${c} cm`, heightLabel: `${h} cm`},
      );
    }
    if (item.includes('Textaufgaben')) {
      const idx = i % 6;
      const situations: [string, number, string, string, MathVisualSpec?][] = [
        [
          'Ein Beet ist 4 m lang und 3 m breit.',
          12,
          'Berechne Länge mal Breite.',
          '4 · 3 = 12 m².',
          {kind: 'rectangle', widthLabel: '4 m', heightLabel: '3 m'},
        ],
        [
          'Ein dreieckiges Segel hat g = 6 m und h = 4 m.',
          12,
          'Für ein Dreieck gilt A = g · h / 2.',
          '6 · 4 ÷ 2 = 12 m².',
          {kind: 'triangle', baseLabel: '6 m', heightLabel: '4 m'},
        ],
        [
          'Ein rechteckiger Rahmen ist 8 cm lang und 5 cm breit. Gesucht ist sein Umfang.',
          26,
          'Addiere Länge und Breite und verdopple.',
          '2 · (8 + 5) = 26 cm.',
          {kind: 'rectangle', widthLabel: '8 cm', heightLabel: '5 cm'},
        ],
        [
          'Ein Trapez hat parallele Seiten 5 cm und 9 cm sowie Höhe 4 cm.',
          28,
          'Nutze A = (a + c) · h / 2.',
          '(5 + 9) · 4 ÷ 2 = 28 cm².',
          {kind: 'trapezoid', aLabel: '9 cm', cLabel: '5 cm', heightLabel: '4 cm'},
        ],
        [
          'Ein Quadrat mit 7 cm Seitenlänge wird mit Farbe bedeckt.',
          49,
          'Die Fläche eines Quadrats ist Seite mal Seite.',
          '7 · 7 = 49 cm².',
          {kind: 'rectangle', widthLabel: '7 cm', heightLabel: '7 cm'},
        ],
        [
          'Zwei rechteckige Platten sind 3×4 cm und 2×5 cm groß.',
          22,
          'Berechne beide Rechtecksflächen und addiere.',
          '3 · 4 + 2 · 5 = 22 cm².',
        ],
      ];
      const s = situations[idx];
      const unit = idx === 0 ? ' m²' : idx === 2 ? ' cm' : ' cm²';
      return numericQuestion(s[0], s[1], unit, s[2], s[3], i, 2, s[4]);
    }
    if (item.includes('Umfang und Inhalt') || item === 'Rechteck' || item === 'Einfache Flächen') {
      const variant = i % 3;
      const a = i + 4;
      const b = i + 3;
      if (variant === 1) {
        return numericQuestion(
          `Dreieck: g = ${a} cm, h = ${b} cm`,
          (a * b) / 2,
          ' cm²',
          'Die Dreiecksfläche ist Grundseite mal Höhe geteilt durch 2.',
          `${a} · ${b} ÷ 2 = ${(a * b) / 2} cm².`,
          i,
          3,
          {kind: 'triangle', baseLabel: `${a} cm`, heightLabel: `${b} cm`},
        );
      }
      if (variant === 2) {
        return numericQuestion(
          `Parallelogramm: g = ${a} cm, h = ${b} cm`,
          a * b,
          ' cm²',
          'Fläche = Grundseite mal zugehörige Höhe.',
          `${a} · ${b} = ${a * b} cm².`,
          i,
          3,
          {kind: 'parallelogram', baseLabel: `${a} cm`, heightLabel: `${b} cm`},
        );
      }
      const perimeter = i % 2 === 0;
      return numericQuestion(
        `Rechteck: a = ${a} cm, b = ${b} cm. ${perimeter ? 'U' : 'A'} = ?`,
        perimeter ? 2 * (a + b) : a * b,
        perimeter ? ' cm' : ' cm²',
        perimeter ? 'Addiere Länge und Breite und verdopple die Summe.' : 'Multipliziere Länge und Breite.',
        perimeter ? `2 · (${a} + ${b}) = ${2 * (a + b)} cm.` : `${a} · ${b} = ${a * b} cm².`,
        i,
        3,
        {kind: 'rectangle', widthLabel: `${a} cm`, heightLabel: `${b} cm`},
      );
    }
    const a = i + 3;
    const b = i + 5;
    const value = item.includes('Umfang') ? 2 * (a + b) : a * b;
    return numericQuestion(
      `${item}: Rechteck ${a} cm × ${b} cm`,
      value,
      item.includes('Umfang') ? ' cm' : ' cm²',
      item.includes('Umfang') ? 'Addiere Länge und Breite und verdopple die Summe.' : 'Multipliziere Länge und Breite.',
      item.includes('Umfang') ? `2 · (${a} + ${b}) = ${value} cm.` : `${a} · ${b} = ${value} cm².`,
      i,
      3,
      {kind: 'rectangle', widthLabel: `${a} cm`, heightLabel: `${b} cm`},
    );
  }
  if (category === 'Funktion') {
    if (item.includes('Lineare Funktion')) return generateLinearFunctionQuestion(i);
    if (item.includes('Gleichungssystem')) {
      const x = i + 2;
      const y = i + 1;
      return buildQuestion(
        `x + y = ${x + y}; x − y = 1`,
        'Welches Wertepaar löst das Gleichungssystem?',
        `x = ${x}, y = ${y}`,
        [`x = ${x + 1}, y = ${y}`, `x = ${x}, y = ${y + 1}`],
        'Addiere die Gleichungen, um zuerst x zu bestimmen. Setze x danach ein.',
        `Die Summe ist ${x + y} und die Differenz ist 1. Daher x = ${x}, y = ${y}.`,
        i,
      );
    }
    if (item.includes('Quadratisch')) {
      const x = i + 1;
      const c = i + 2;
      const val = x * x + c;
      return numericQuestion(
        `f(x) = x² + ${c}, x = ${x}`,
        val,
        '',
        `Setze ${x} ein und berechne zuerst die Potenz.`,
        `${x}² + ${c} = ${val}.`,
        i,
        2,
      );
    }
    const a = i + 2;
    const b = i + 1;
    const x = i + 2;
    const y = a * x + b;
    return numericQuestion(
      `f(x) = ${a}x + ${b}, x = ${x}`,
      y,
      '',
      'Setze den x-Wert in die Funktionsgleichung ein.',
      `${a} · ${x} + ${b} = ${y}.`,
      i,
      2,
    );
  }
  if (category === 'Gleichung') {
    if (item.includes('Terme aufstellen')) {
      const price = i + 3;
      const count = i + 2;
      const fee = i + 1;
      return buildQuestion(
        `${count} Hefte kosten je ${price} €. Dazu kommen ${fee} € Versand.`,
        'Welcher Term beschreibt den Gesamtpreis?',
        `${count}x + ${fee}`,
        [`${count} + ${price}x`, `${price} + ${fee}x`],
        'Preis pro Heft mal Anzahl, danach die Versandkosten addieren.',
        `${count} Hefte kosten ${count}x Euro. Mit Versand ergibt das ${count}x + ${fee}.`,
        i,
      );
    }
    if (item.includes('Quadratische Gleichung')) {
      const x = i + 2;
      return buildQuestion(
        `x² = ${x * x}`,
        'Welche Lösungen hat die Gleichung?',
        `x = ±${x}`,
        [`x = ${x}`, `x = ${x * x}`],
        'Eine positive und eine negative Zahl haben dasselbe Quadrat.',
        `(${x})² = ${x * x} und (−${x})² = ${x * x}; also x = ±${x}.`,
        i,
      );
    }
    if (item.includes('Binomisch')) {
      const a = i + 2;
      return buildQuestion(
        `(x + ${a})²`,
        'Welche binomische Formel passt?',
        `x² + ${2 * a}x + ${a * a}`,
        [`x² + ${a}x + ${a}`, `x² + ${a * a}`],
        'Nutze (x + a)² = x² + 2ax + a².',
        `(x + ${a})² = x² + ${2 * a}x + ${a * a}.`,
        i,
      );
    }
    if (item.includes('Formeln umstellen')) return generateFormulaRearrangement(i);
    if (item.includes('Terme vereinfachen')) {
      const a = i + 2;
      const b = i + 3;
      return buildQuestion(
        `${a}x + ${b}x`,
        'Fasse gleichartige Terme zusammen.',
        `${a + b}x`,
        [`${a * b}x`, `${a + b}`],
        'Addiere die Koeffizienten vor dem x.',
        `${a}x + ${b}x = ${a + b}x.`,
        i,
      );
    }
    if (item.includes('Terme berechnen')) {
      const a = i + 2;
      const b = i + 1;
      const x = i + 3;
      const v = a * x - b;
      return numericQuestion(
        `${a}x − ${b} für x = ${x}`,
        v,
        '',
        'Setze den x-Wert ein und rechne zuerst die Multiplikation.',
        `${a} · ${x} − ${b} = ${v}.`,
        i,
        2,
      );
    }
    const x = i + 3;
    const add = i + 4;
    const total = x + add;
    return numericQuestion(
      `x + ${add} = ${total}`,
      x,
      '',
      `Ziehe ${add} auf beiden Seiten ab.`,
      `x = ${total} − ${add} = ${x}.`,
      i,
      2,
    );
  }
  if (category === 'Größen') {
    const meters = i + 1;
    if (item.includes('subtrahieren')) {
      return numericQuestion(
        `${meters + 2} m − 75 cm`,
        (meters + 2) * 100 - 75,
        ' cm',
        'Wandle zuerst Meter in Zentimeter um.',
        `${(meters + 2) * 100} − 75 = ${(meters + 2) * 100 - 75} cm.`,
        i,
        25,
      );
    }
    if (item.includes('addieren')) {
      return numericQuestion(
        `${meters} kg + 500 g`,
        meters * 1000 + 500,
        ' g',
        'Wandle Kilogramm in Gramm um und addiere dann.',
        `${meters * 1000} g + 500 g = ${meters * 1000 + 500} g.`,
        i,
        100,
      );
    }
    return numericQuestion(
      `${meters + 1} m = ? cm`,
      (meters + 1) * 100,
      ' cm',
      'Ein Meter hat 100 Zentimeter.',
      `${meters + 1} · 100 = ${(meters + 1) * 100} cm.`,
      i,
      100,
    );
  }
  if (category === 'Körper') {
    if (item.includes('Verschiedene Körper')) {
      if (i === 0)
        return numericQuestion(
          'Quader: a = 4 cm, b = 3 cm, h = 2 cm. Volumen?',
          24,
          ' cm³',
          'Das Quader-Volumen ist Länge mal Breite mal Höhe.',
          '4 · 3 · 2 = 24 cm³.',
          i,
          4,
          {kind: 'solid3d', solid: 'cuboid', dimensions: {a: 4, b: 3, h: 2, unit: 'cm'}, label: 'Quader'},
        );
      if (i === 1)
        return numericQuestion(
          'Quader: a = 4 cm, b = 3 cm, h = 2 cm. Oberfläche?',
          52,
          ' cm²',
          'Addiere die Flächen der drei verschiedenen Seitenpaare und verdopple.',
          'O = 2 · (4·3 + 4·2 + 3·2) = 52 cm².',
          i,
          8,
          {kind: 'solid3d', solid: 'cuboid', dimensions: {a: 4, b: 3, h: 2, unit: 'cm'}, label: 'Quader'},
        );
      if (i === 2)
        return numericQuestion(
          'Prisma: Grundfläche G = 12 cm², Höhe h = 5 cm. Volumen?',
          60,
          ' cm³',
          'Für ein Prisma gilt V = G · h.',
          '12 · 5 = 60 cm³.',
          i,
          10,
          {
            kind: 'solid3d',
            solid: 'triangularPrism',
            dimensions: {a: 5.2, h: 5, unit: 'cm', baseAreaLabel: '12 cm²'},
            label: 'Dreiecksprisma',
          },
        );
      if (i === 3)
        return buildQuestion(
          'Zylinder: r = 2 cm, h = 3 cm',
          'Wie lautet das Volumen mit π?',
          '12π cm³',
          ['6π cm³', '10π cm³'],
          'Berechne π · r² · h.',
          'V = π · 2² · 3 = 12π cm³.',
          i,
          {kind: 'solid3d', solid: 'cylinder', dimensions: {r: 2, h: 3, unit: 'cm'}, label: 'Zylinder'},
        );
      if (i === 4)
        return numericQuestion(
          'Pyramide: G = 24 cm², h = 6 cm. Volumen?',
          48,
          ' cm³',
          'Für eine Pyramide gilt V = G · h / 3.',
          '24 · 6 ÷ 3 = 48 cm³.',
          i,
          8,
          {
            kind: 'solid3d',
            solid: 'squarePyramid',
            dimensions: {a: 6, b: 4, h: 6, unit: 'cm', baseAreaLabel: '24 cm²'},
            label: 'Pyramide',
          },
        );
      if (i === 5)
        return buildQuestion(
          'Kegel: r = 3 cm, h = 4 cm',
          'Wie lautet das Volumen mit π?',
          '12π cm³',
          ['36π cm³', '9π cm³'],
          'Für den Kegel gilt V = π · r² · h / 3.',
          'V = π · 3² · 4 ÷ 3 = 12π cm³.',
          i,
          {kind: 'solid3d', solid: 'cone', dimensions: {r: 3, h: 4, unit: 'cm'}, label: 'Kegel'},
        );
      return buildQuestion(
        'Kugel: r = 3 cm',
        'Wie lautet die Oberfläche mit π?',
        '36π cm²',
        ['12π cm²', '27π cm²'],
        'Für die Kugeloberfläche gilt O = 4πr².',
        'O = 4π · 3² = 36π cm².',
        i,
        {kind: 'solid3d', solid: 'sphere', dimensions: {r: 3, unit: 'cm'}, label: 'Kugel'},
      );
    }
    if (item.includes('Zylinder')) {
      const r = i + 1;
      const h = i + 2;
      return buildQuestion(
        `Zylinder: r = ${r} cm, h = ${h} cm`,
        'Gib das Volumen mit π an.',
        `${r * r * h}π cm³`,
        [`${r * h}π cm³`, `${r * r + h}π cm³`],
        'Für einen Zylinder gilt V = πr²h.',
        `π · ${r}² · ${h} = ${r * r * h}π cm³.`,
        i,
        {kind: 'solid3d', solid: 'cylinder', dimensions: {r, h, unit: 'cm'}, label: 'Zylinder'},
      );
    }
    if (item.includes('Kugel')) {
      const r = i + 1;
      const coeff = (4 * r ** 3) / 3;
      return buildQuestion(
        `Kugel: r = ${r} cm`,
        'Gib das Volumen mit π an.',
        `${coeff}π cm³`,
        [`${coeff + 4}π cm³`, `${Math.max(1, coeff - 4)}π cm³`],
        'Für eine Kugel gilt V = 4/3 · π · r³.',
        `4/3 · π · ${r}³ = ${coeff}π cm³.`,
        i,
        {kind: 'solid3d', solid: 'sphere', dimensions: {r, unit: 'cm'}, label: 'Kugel'},
      );
    }
    if (item.toLocaleLowerCase('de').includes('stumpf')) {
      const bottom = 4 + i;
      const top = 1 + i;
      const height = 3 + i;
      const value = (height / 3) * (bottom * bottom + top * top + bottom * top);
      return numericQuestion(
        `Kegelstumpf: R = ${bottom}, r = ${top}, h = ${height} cm`,
        value,
        'π cm³',
        'V = h/3 · (R² + r² + Rr).',
        `${height}/3 · (${bottom}² + ${top}² + ${bottom}·${top}) = ${value}π cm³.`,
        i,
        4,
        {
          kind: 'solid3d',
          solid: 'coneFrustum',
          dimensions: {R: bottom, r: top, h: height, unit: 'cm'},
          label: 'Kegelstumpf',
        },
      );
    }
    if (item.includes('Körper erkennen')) {
      const shapes: {
        name: string;
        faces: number;
        solid:
          | 'triangularPrism'
          | 'cube'
          | 'tetrahedron'
          | 'cuboid'
          | 'pentagonalPrism'
          | 'squarePyramid';
        dimensions: {a?: number; b?: number; h?: number; unit: string};
      }[] = [
        {name: 'Dreiecksprisma', faces: 5, solid: 'triangularPrism', dimensions: {a: 4, h: 5, unit: 'cm'}},
        {name: 'Würfel', faces: 6, solid: 'cube', dimensions: {a: 4, unit: 'cm'}},
        {name: 'Tetraeder', faces: 4, solid: 'tetrahedron', dimensions: {a: 5, unit: 'cm'}},
        {name: 'Quader', faces: 6, solid: 'cuboid', dimensions: {a: 5, b: 3, h: 3.5, unit: 'cm'}},
        {name: 'Fünfeckprisma', faces: 7, solid: 'pentagonalPrism', dimensions: {a: 3, h: 5, unit: 'cm'}},
        {
          name: 'Pyramide mit quadratischer Grundfläche',
          faces: 5,
          solid: 'squarePyramid',
          dimensions: {a: 4, b: 4, h: 5.5, unit: 'cm'},
        },
      ];
      const shape = shapes[i % shapes.length];
      return numericQuestion(
        `${shape.name}: Anzahl der Flächen`,
        shape.faces,
        '',
        'Drehe den 3D-Körper und klicke jede Grund- und Seitenfläche einmal an, um sie zu zählen.',
        `Ein ${shape.name} hat ${shape.faces} Flächen.`,
        i,
        1,
        {
          kind: 'solid3d',
          solid: shape.solid,
          dimensions: shape.dimensions,
          label: shape.name,
          showDimensions: false,
          hideFaceTotal: true,
        },
      );
    }
    if (item.includes('Zusammengesetzte Körper')) {
      const cube = i + 2;
      const value = cube * cube * cube * 2;
      return numericQuestion(
        `Zwei Würfel mit Kantenlänge ${cube} cm`,
        value,
        ' cm³',
        'Berechne ein Würfelvolumen und verdopple es.',
        `2 · ${cube}³ = ${value} cm³.`,
        i,
        cube * cube,
        {
          kind: 'solid3d',
          solid: 'doubleCube',
          dimensions: {a: cube, unit: 'cm'},
          label: 'Doppelwürfel',
        },
      );
    }
    if (item.includes('Karel 3D')) {
      const side = i + 2;
      return numericQuestion(
        `Würfel mit Kantenlänge ${side} Einheiten`,
        side ** 3,
        ' Würfeleinheiten',
        'Das Volumen ist Kantenlänge hoch drei.',
        `${side} · ${side} · ${side} = ${side ** 3}.`,
        i,
        side * side,
        {
          kind: 'solid3d',
          solid: 'cube',
          dimensions: {a: side, unit: 'E'},
          label: `Würfel (${side}×${side}×${side})`,
          unitGrid: Math.min(8, side),
        },
      );
    }
    if (item.includes('Bastelvorlage')) {
      const side = i + 2;
      return numericQuestion(
        `Würfelnetz: Kantenlänge ${side} cm`,
        6 * side * side,
        ' cm²',
        'Ein Würfel hat sechs gleich große quadratische Seitenflächen. Klappe das Netz zum Prüfen zusammen!',
        `6 · ${side}² = ${6 * side * side} cm² Papierfläche.`,
        i,
        side * 2,
        {
          kind: 'solid3d',
          solid: 'cube',
          dimensions: {a: side, unit: 'cm'},
          label: 'Würfelnetz',
          initialUnfold: 0.92,
        },
      );
    }
    if (item.includes('Oberflächeninhalt')) {
      if (i % 2 === 0) {
        const a = 3 + (i % 7);
        const o = 6 * a * a;
        return numericQuestion(
          `Würfel: a = ${a} cm. Oberfläche O = ?`,
          o,
          ' cm²',
          'Ein Würfel hat 6 gleich große Quadratflächen: O = 6 · a².',
          `O = 6 · ${a}² = 6 · ${a * a} = ${o} cm².`,
          i,
          a * 2,
          {
            kind: 'solid3d',
            solid: 'cube',
            dimensions: {a, unit: 'cm'},
            label: 'Würfel',
            initialUnfold: 0.4,
          },
        );
      }
      const a = 3 + (i % 5);
      const b = 2 + (i % 4);
      const h = 4 + (i % 5);
      const o = 2 * (a * b + a * h + b * h);
      return numericQuestion(
        `Quader: a = ${a} cm, b = ${b} cm, h = ${h} cm. Oberfläche O = ?`,
        o,
        ' cm²',
        'Ein Quader hat 3 Paare gegenüberliegender Rechtecke: O = 2 · (a·b + a·h + b·h).',
        `O = 2 · (${a * b} + ${a * h} + ${b * h}) = ${o} cm².`,
        i,
        6,
        {
          kind: 'solid3d',
          solid: 'cuboid',
          dimensions: {a, b, h, unit: 'cm'},
          label: 'Quader',
          initialUnfold: 0.4,
        },
      );
    }
    if (item.includes('Kegel') || item.includes('Pyramide') || item.includes('Prisma') || item.includes('Quader')) {
      const a = i + 2;
      const b = i + 3;
      const h = i + 4;
      if (item.includes('Prisma')) {
        const prismKinds = ['triangularPrism', 'pentagonalPrism', 'hexagonalPrism'] as const;
        const pKind = prismKinds[i % prismKinds.length];
        const pLabel =
          pKind === 'triangularPrism'
            ? 'Dreiecksprisma'
            : pKind === 'pentagonalPrism'
              ? 'Fünfeckprisma'
              : 'Sechseckprisma';
        return numericQuestion(
          `Prisma: Grundfläche ${a * b} cm², Höhe ${h} cm`,
          a * b * h,
          ' cm³',
          'Prismenvolumen = Grundfläche mal Körperhöhe.',
          `${a * b} · ${h} = ${a * b * h} cm³.`,
          i,
          6,
          {
            kind: 'solid3d',
            solid: pKind,
            dimensions: {a: Math.max(2.5, a), h, unit: 'cm', baseAreaLabel: `${a * b} cm²`},
            label: pLabel,
          },
        );
      }
      if (item.includes('Kegel')) {
        const approxR = Number(Math.sqrt((a * b) / Math.PI).toFixed(1));
        return numericQuestion(
          `${item}: Grundfläche ${a * b} cm², Höhe ${h} cm`,
          (a * b * h) / 3,
          ' cm³',
          'Pyramiden- und Kegelvolumen sind Grundfläche mal Höhe geteilt durch 3.',
          `${a * b} · ${h} ÷ 3 = ${(a * b * h) / 3} cm³.`,
          i,
          3,
          {
            kind: 'solid3d',
            solid: 'cone',
            dimensions: {r: Math.max(1.5, approxR), h, unit: 'cm', baseAreaLabel: `${a * b} cm²`},
            label: 'Kegel',
          },
        );
      }
      if (item.includes('Pyramide')) {
        return numericQuestion(
          `${item}: Grundfläche ${a * b} cm², Höhe ${h} cm`,
          (a * b * h) / 3,
          ' cm³',
          'Pyramiden- und Kegelvolumen sind Grundfläche mal Höhe geteilt durch 3.',
          `${a * b} · ${h} ÷ 3 = ${(a * b * h) / 3} cm³.`,
          i,
          3,
          {
            kind: 'solid3d',
            solid: 'squarePyramid',
            dimensions: {a, b, h, unit: 'cm', baseAreaLabel: `${a * b} cm²`},
            label: 'Pyramide',
          },
        );
      }
      return numericQuestion(
        `Quader: Grundfläche ${a * b} cm², Höhe ${h} cm`,
        a * b * h,
        ' cm³',
        'Quader- und Prismenvolumen = Grundfläche mal Körperhöhe.',
        `${a * b} · ${h} = ${a * b * h} cm³.`,
        i,
        6,
        {
          kind: 'solid3d',
          solid: 'cuboid',
          dimensions: {a, b, h, unit: 'cm', baseAreaLabel: `${a * b} cm²`},
          label: 'Quader',
        },
      );
    }
    return buildQuestion(
      `${item}: Wie viele Flächen hat ein Würfel?`,
      'Wähle die richtige Anzahl.',
      '6',
      ['4', '8'],
      'Ein Würfel hat oben, unten und vier Seitenflächen.',
      'Ein Würfel hat sechs Flächen, acht Ecken und zwölf Kanten.',
      i,
      {
        kind: 'solid3d',
        solid: 'cube',
        dimensions: {a: 4, unit: 'cm'},
        label: 'Würfel',
        showDimensions: false,
        hideFaceTotal: true,
      },
    );
  }
  if (category === 'Kopfrechnen' || category === 'Schriftliches Rechnen') {
    const a = 24 + 7 * i;
    const b = 13 + 3 * i;
    if (category === 'Schriftliches Rechnen') {
      if (i % 4 === 1)
        return numericQuestion(
          `${a + b} − ${b}`,
          a,
          '',
          'Subtrahiere stellenweise und entbündle bei Bedarf.',
          `${a + b} − ${b} = ${a}.`,
          i,
          4,
        );
      if (i % 4 === 2)
        return numericQuestion(
          `${a} · ${i + 3}`,
          a * (i + 3),
          '',
          'Multipliziere erst mit den Einern, dann mit den Zehnern.',
          `${a} · ${i + 3} = ${a * (i + 3)}.`,
          i,
          10,
        );
      if (i % 4 === 3)
        return numericQuestion(
          `${a * (i + 2)} ÷ ${i + 2}`,
          a,
          '',
          'Nutze die Umkehraufgabe zur Division.',
          `${a} · ${i + 2} = ${a * (i + 2)}.`,
          i,
          5,
        );
    }
    if (item.includes('Multiplizieren') || item.includes('Reihe')) {
      const x = i + 4;
      const y = (i % 8) + 2;
      return numericQuestion(
        `${x} · ${y}`,
        x * y,
        '',
        'Nutze die Einmaleinsreihe und zerlege bei Bedarf.',
        `${x} · ${y} = ${x * y}.`,
        i,
        3,
      );
    }
    if (item.includes('Dividieren')) {
      const x = i + 3;
      const y = i + 2;
      return numericQuestion(
        `${x * y} ÷ ${y}`,
        x,
        '',
        'Überlege, welche Zahl mal dem Divisor den Dividend ergibt.',
        `${y} · ${x} = ${x * y}.`,
        i,
        2,
      );
    }
    if (item.includes('Subtrahieren')) {
      return numericQuestion(
        `${a + b} − ${b}`,
        a,
        '',
        'Ergänze vom Subtrahenden zum Minuenden.',
        `${a + b} − ${b} = ${a}.`,
        i,
        4,
      );
    }
    if (item.includes('Knobeleien')) {
      return numericQuestion(
        `${i + 2}, ${i + 4}, ${i + 6}, ?`,
        i + 8,
        '',
        'Die Zahlenfolge wächst jeweils um denselben Abstand.',
        'Jede Zahl ist um 2 größer als die vorherige.',
        i,
        2,
      );
    }
    return numericQuestion(`${a} + ${b}`, a + b, '', 'Rechne in Zehner und Einer zerlegt.', `${a} + ${b} = ${a + b}.`, i, 5);
  }
  if (category === 'Potenz') {
    if (item.includes('10er-Potenz')) {
      const exp = i + 1;
      return numericQuestion(
        `10^${exp}`,
        10 ** exp,
        '',
        'Bei 10er-Potenzen ist die Anzahl der Nullen der Exponent.',
        `10^${exp} = ${10 ** exp}.`,
        i,
        10 ** exp,
      );
    }
    if (item.includes('Rechnen mit Potenzen')) {
      const base = i + 2;
      const a = i + 1;
      const b = i + 2;
      return buildQuestion(
        `${base}^${a} · ${base}^${b}`,
        'Vereinfache den Ausdruck.',
        `${base}^${a + b}`,
        [`${base}^${a * b}`, `${base + base}^${a + b}`],
        'Bei gleicher Basis werden beim Multiplizieren die Exponenten addiert.',
        `${base}^${a} · ${base}^${b} = ${base}^${a + b}.`,
        i,
      );
    }
    if (item.includes('Wurzel')) {
      const r = i + 3;
      return numericQuestion(
        `√${r * r}`,
        r,
        '',
        'Welche Zahl mal sich selbst ergibt den Radikanden?',
        `${r} · ${r} = ${r * r}, also √${r * r} = ${r}.`,
        i,
        2,
      );
    }
    if (item.includes('Logarithmus')) {
      const e = i + 2;
      const value = 2 ** e;
      return numericQuestion(
        `log₂(${value})`,
        e,
        '',
        'Der Logarithmus fragt: Zu welcher Potenz muss ich 2 erheben?',
        `2^${e} = ${value}, also log₂(${value}) = ${e}.`,
        i,
        1,
      );
    }
    if (item.includes('Wachstum')) {
      const start = 10 * n;
      const factor = 2 + (i % 2);
      const periods = 2 + Math.floor(i / 2);
      const value = start * factor ** periods;
      return numericQuestion(
        `${start} wächst ${periods} Schritte lang jeweils mit Faktor ${factor}`,
        value,
        '',
        'Multipliziere den Anfangswert in jedem Schritt mit dem Wachstumsfaktor.',
        `${start} · ${factor}^${periods} = ${value}.`,
        i,
        Math.max(5, factor ** periods),
      );
    }
    const base = i + 2;
    const exp = 2 + (i % 3);
    const value = base ** exp;
    return numericQuestion(
      `${base}^${exp}`,
      value,
      '',
      `Multipliziere ${base} insgesamt ${exp}-mal mit sich selbst.`,
      `${base}^${exp} = ${value}.`,
      i,
      Math.max(2, base),
    );
  }
  if (category === 'Prozent') {
    const base = [40, 60, 80, 120, 200, 240][i % 6];
    const p = [10, 20, 25, 5, 15, 50][i % 6];
    if (item.includes('Dreisatz')) {
      const quantity = i + 2;
      const unitPrice = (i + 2) * 3;
      const target = quantity + 3;
      const result = target * 3;
      return numericQuestion(
        `${quantity} Hefte kosten ${unitPrice} €. Was kosten ${target} Hefte?`,
        result,
        ' €',
        'Rechne zuerst auf ein Heft herunter, dann auf die gesuchte Anzahl hoch.',
        `${unitPrice} € ÷ ${quantity} = 3 € pro Heft; ${target} · 3 € = ${result} €.`,
        i,
        3,
      );
    }
    if (item.includes('PW · PS · GW')) {
      if (i % 3 === 0)
        return numericQuestion(
          `${p}% von ${base} = W`,
          (base * p) / 100,
          '',
          'Prozentwert: W = G · p / 100.',
          `${base} · ${p} ÷ 100 = ${(base * p) / 100}.`,
          i,
          4,
        );
      if (i % 3 === 1)
        return numericQuestion(
          `${(base * p) / 100} von ${base} = p%`,
          p,
          ' %',
          'Prozentsatz: p = W ÷ G · 100.',
          `${(base * p) / 100} ÷ ${base} · 100 = ${p}%.`,
          i,
          5,
        );
      const w = (base * p) / 100;
      return numericQuestion(
        `${w} sind ${p}% von G`,
        base,
        '',
        'Grundwert: G = W ÷ (p / 100).',
        `${w} ÷ ${p / 100} = ${base}.`,
        i,
        20,
      );
    }
    if (item.includes('Textaufgaben')) {
      const original = 50 + i * 20;
      const discount = [10, 20, 25, 5, 15, 30][i % 6];
      const result = (original * (100 - discount)) / 100;
      return numericQuestion(
        `Ein ${original} € teurer Artikel wird um ${discount}% reduziert. Neuer Preis?`,
        result,
        ' €',
        'Ziehe den Rabatt vom Grundwert ab oder berechne direkt den verbleibenden Prozentsatz.',
        `${original} · (100 − ${discount}) ÷ 100 = ${fmtMoney(result)}.`,
        i,
        5,
      );
    }
    if (item.includes('Grundwert') && item.includes('erhöht')) {
      if (i < 9) {
        const examples = [
          [200, 30],
          [160, 60],
          [250, 40],
          [180, 25],
          [120, 15],
          [400, 75],
          [300, 36],
          [240, 80],
          [1800, 4],
        ][i];
        const [original, rate] = examples;
        const value = (original * rate) / 100;
        const unit = i === 8 ? ' g' : ' €';
        return numericQuestion(
          `${value}${unit} sind ${rate}% von G. Grundwert G = ?`,
          original,
          unit,
          'Teile den Prozentwert durch den Prozentsatz als Dezimalzahl.',
          `${value} ÷ ${rate / 100} = ${original}${unit}.`,
          i,
          20,
        );
      }
      if (i < 20) {
        const step = i - 9;
        const rate = [5, 10, 12, 15, 20, 25, 30, 8, 18, 40, 50][step];
        const original = 200 + step * 100;
        const increased = step % 2 === 0;
        const factor = increased ? 1 + rate / 100 : 1 - rate / 100;
        const finalValue = Math.round(original * factor * 100) / 100;
        return numericQuestion(
          `${finalValue} € nach einer ${increased ? 'Erhöhung' : 'Verringerung'} um ${rate}%. Ursprünglicher Grundwert?`,
          original,
          ' €',
          `Der Endwert entspricht ${increased ? 100 + rate : 100 - rate}% des ursprünglichen Werts. Teile durch ${factor}.`,
          `${finalValue} ÷ ${factor} = ${fmtMoney(original)}.`,
          i,
          20,
        );
      }
      const stories: [string, number, string, string, string][] = [
        [
          '48 Vereinsmitglieder sind 30% der gesamten Gruppe. Wie viele Mitglieder gibt es?',
          160,
          ' Mitglieder',
          'Teile 48 durch 0,30.',
          '48 ÷ 0,30 = 160 Mitglieder.',
        ],
        [
          '204 Personen beendeten einen Lauf. 15% schieden aus. Wie viele starteten?',
          240,
          ' Personen',
          'Die 204 Personen entsprechen 85% der gestarteten Gruppe.',
          '204 ÷ 0,85 = 240 Personen.',
        ],
        ['72 g Salz sind 4% einer Salzlösung. Wie viel wiegt die Lösung?', 1800, ' g', '72 g entsprechen 4%; teile durch 0,04.', '72 ÷ 0,04 = 1 800 g.'],
        [
          'Nach einer Erhöhung um 12% sind es 2 016 Schüler. Wie viele waren es vorher?',
          1800,
          ' Schüler',
          'Der neue Wert entspricht 112% des alten Werts.',
          '2 016 ÷ 1,12 = 1 800 Schüler.',
        ],
        [
          'Ein Bruttopreis von 357 € enthält 19% Mehrwertsteuer. Wie hoch ist der Nettopreis?',
          300,
          ' €',
          '357 € entsprechen 119% des Nettopreises.',
          '357 ÷ 1,19 = 300 €.',
        ],
        [
          'Ein reduzierter Preis beträgt 210 €. Das entspricht 70% des alten Preises. Wie hoch war er?',
          300,
          ' €',
          'Teile den Endpreis durch 0,70.',
          '210 ÷ 0,70 = 300 €.',
        ],
        [
          'Ein Bauteil wiegt 128 kg von insgesamt 160 kg. Wie viel Prozent sind das?',
          80,
          ' %',
          'Teile 128 durch 160 und multipliziere mit 100.',
          '128 ÷ 160 · 100 = 80%.',
        ],
        [
          'Ein Vorrat sank um 12% auf 44 000 Stück. Wie groß war er zuvor?',
          50000,
          ' Stück',
          'Der Endbestand entspricht 88% des ursprünglichen Bestands.',
          '44 000 ÷ 0,88 = 50 000 Stück.',
        ],
      ];
      const story = stories[(i - 20) % stories.length];
      return numericQuestion(story[0], story[1], story[2], story[3], story[4], i, Math.max(5, story[1] / 10));
    }
    if (item.includes('Bruch und Prozent') || item.includes('Anschauung')) {
      const pairs = [
        ['25%', '1/4', '1/2', '3/4'],
        ['50%', '1/2', '1/4', '3/5'],
        ['75%', '3/4', '2/3', '1/4'],
        ['20%', '1/5', '1/4', '1/2'],
        ['10%', '1/10', '1/5', '1/2'],
        ['40%', '2/5', '1/4', '3/5'],
      ][i % 6];
      return buildQuestion(
        `${pairs[0]} als vollständig gekürzter Bruch`,
        'Welche Darstellung stimmt?',
        pairs[1],
        [pairs[2], pairs[3]],
        'Schreibe den Prozentsatz als Bruch mit 100 im Nenner und kürze.',
        `${pairs[0]} = ${pairs[1]}.`,
        i,
      );
    }
    if (item.includes('Prozentsatz')) {
      return numericQuestion(
        `${(base * p) / 100} von ${base} = ?`,
        p,
        ' %',
        'Teile den Prozentwert durch den Grundwert und multipliziere mit 100.',
        `${(base * p) / 100} ÷ ${base} · 100 = ${p}%.`,
        i,
        5,
      );
    }
    if (item.includes('Grundwert')) {
      const w = (base * p) / 100;
      return numericQuestion(
        `${w} sind ${p}% von G. G = ?`,
        base,
        '',
        'Teile den Prozentwert durch den Prozentsatz als Dezimalzahl.',
        `${w} ÷ ${p / 100} = ${base}.`,
        i,
        20,
      );
    }
    return numericQuestion(
      `${p}% von ${base}`,
      (base * p) / 100,
      '',
      'Berechne erst 1% und multipliziere mit dem Prozentsatz.',
      `${base} · ${p} ÷ 100 = ${(base * p) / 100}.`,
      i,
      4,
    );
  }
  if (category === 'Rationale Zahlen') {
    const a = i + 3;
    const b = i + 1;
    if (i % 3 === 0)
      return numericQuestion(
        `−${a} + ${b}`,
        b - a,
        '',
        'Bewege dich auf der Zahlengeraden von −a um b Schritte nach rechts.',
        `−${a} + ${b} = ${b - a}.`,
        i,
        2,
      );
    if (i % 3 === 1)
      return numericQuestion(
        `${a} − ${a + b}`,
        -b,
        '',
        'Wenn du mehr abziehst, als du hast, wird das Ergebnis negativ.',
        `${a} − ${a + b} = −${b}.`,
        i,
        2,
      );
    return numericQuestion(
      `−${a} · (−${b})`,
      a * b,
      '',
      'Zwei negative Faktoren ergeben ein positives Produkt.',
      `${a} · ${b} = ${a * b}.`,
      i,
      3,
    );
  }
  if (category === 'Wahrscheinlichkeit') {
    if (item.includes('Erwartungswert')) {
      const probs = [
        [0.2, 0.5, 0.3],
        [0.5, 0.3, 0.2],
        [0.1, 0.3, 0.6],
        [0.4, 0.4, 0.2],
        [0.25, 0.5, 0.25],
        [0.6, 0.2, 0.2],
      ][i % 6];
      const value = probs[0] + 2 * probs[1] + 3 * probs[2];
      const display = (x: number) => x.toFixed(2).replace(/0$/, '').replace('.', ',');
      const wrong = [display(value + 0.3), display(value - 0.4)];
      return buildQuestion(
        `Werte 1, 2, 3 mit P = ${probs.map(display).join('; ')}`,
        'Wie groß ist der Erwartungswert?',
        display(value),
        wrong,
        'Multipliziere jeden Wert mit seiner Wahrscheinlichkeit und addiere.',
        `1·${display(probs[0])} + 2·${display(probs[1])} + 3·${display(probs[2])} = ${display(value)}.`,
        i,
      );
    }
    if (item.includes('Relative Häufigkeit')) {
      if (i % 2 === 0) {
        const count = 3 + i;
        const total = 10 + i * 2;
        const pct = Math.round((count / total) * 100);
        return numericQuestion(
          `${count} Treffer bei ${total} Versuchen`,
          pct,
          ' %',
          'Relative Häufigkeit = Treffer ÷ Versuche · 100.',
          `${count} ÷ ${total} · 100 ≈ ${pct}%.`,
          i,
          10,
        );
      }
      const data = [
        [2, 3, 4, 7, 9],
        [1, 3, 5, 6, 8],
        [2, 4, 6, 8, 10],
      ][Math.floor(i / 2) % 3];
      return numericQuestion(
        `Sortierte Daten: ${data.join(', ')}. Bestimme den Median.`,
        data[2],
        '',
        'Bei fünf sortierten Werten ist der mittlere Wert der Median.',
        `Der mittlere der fünf Werte ist ${data[2]}.`,
        i,
        2,
      );
    }
    if (item.includes('Kombinieren')) {
      const a = i + 2;
      const b = i + 3;
      return numericQuestion(
        `${a} Oberteile und ${b} Hosen`,
        a * b,
        ' Kombinationen',
        'Jedes Oberteil lässt sich mit jeder Hose kombinieren.',
        `${a} · ${b} = ${a * b} Kombinationen.`,
        i,
        2,
      );
    }
    if (item.includes('Mehrstufig')) {
      const stages = i + 2;
      const value = 2 ** stages;
      return numericQuestion(
        `${stages} Münzwürfe: mögliche Ergebnisfolgen`,
        value,
        '',
        'Bei jedem Wurf gibt es zwei mögliche Ergebnisse. Multipliziere 2 insgesamt so oft wie die Anzahl der Würfe.',
        `2^${stages} = ${value} Ergebnisfolgen.`,
        i,
        2,
      );
    }
    const outcomes = i + 2;
    return buildQuestion(
      `Urne: 1 rote und ${outcomes - 1} blaue Kugeln`,
      'Wie groß ist P(rot)?',
      `1/${outcomes}`,
      [`1/${outcomes + 1}`, `2/${outcomes}`],
      'Günstige Ergebnisse geteilt durch alle gleich wahrscheinlichen Ergebnisse.',
      `Es gibt 1 rote von ${outcomes} Kugeln: P(rot) = 1/${outcomes}.`,
      i,
    );
  }
  if (category === 'Zins') {
    const capital = 100 * (i + 2);
    const rate = [2, 3, 4, 5, 6, 8][i % 6];
    if (item.includes('Zinseszins')) {
      const amount = capital * (1 + rate / 100) ** 2;
      return numericQuestion(
        `${capital} € zu ${rate}% für 2 Jahre`,
        amount,
        ' €',
        'Für jedes Jahr wird das Kapital mit 1 + p/100 multipliziert.',
        `${capital} · 1,${String(rate).padStart(2, '0')}² ≈ ${fmtMoney(amount)}.`,
        i,
        10,
      );
    }
    if (item.includes('Tageszins') && i % 2 === 1) {
      const days = [30, 45, 60, 90, 120, 180][i % 6];
      const interest = ((capital * rate) / 100) * (days / 360);
      return numericQuestion(
        `${capital} € zu ${rate}% für ${days} Tage (kaufmännisches Jahr)`,
        interest,
        ' €',
        'Berechne den Jahreszins und multipliziere mit Tage / 360.',
        `${capital} · ${rate}/100 · ${days}/360 = ${fmtMoney(interest)}.`,
        i,
        2,
      );
    }
    const months = item.includes('Monats') ? [2, 3, 4, 5, 6, 9][i % 6] : 12;
    const interest = ((capital * rate) / 100) * (months / 12);
    return numericQuestion(
      `${capital} € zu ${rate}% für ${months} Monate`,
      interest,
      ' €',
      'Jahreszinsen = Kapital · Zinssatz / 100; für Monate anteilig rechnen.',
      `${capital} · ${rate}/100 · ${months}/12 = ${fmtMoney(interest)}.`,
      i,
      5,
    );
  }
  if (category === 'Zuordnung') {
    const count = i + 2;
    const unit = i + 3;
    if (item.includes('Umgekehrt')) {
      const workers = 2 + i;
      const days = 24;
      return numericQuestion(
        `${workers} Personen brauchen ${days} Tage. Bei ${workers * 2} Personen?`,
        days / 2,
        ' Tage',
        'Bei umgekehrter Proportionalität bleibt Personen · Tage gleich.',
        `${workers} · ${days} ÷ ${workers * 2} = ${days / 2} Tage.`,
        i,
        3,
      );
    }
    if (item.includes('Einführung')) {
      const examples = [
        ['Anzahl gleicher Hefte und Gesamtpreis', 'proportional', 'umgekehrt proportional', 'unabhängig'],
        ['Anzahl Arbeiter und benötigte Zeit für dieselbe Arbeit', 'umgekehrt proportional', 'proportional', 'unabhängig'],
        ['Zurückgelegte Strecke und Zeit bei gleichbleibender Geschwindigkeit', 'proportional', 'umgekehrt proportional', 'unabhängig'],
        ['Anzahl gleicher Flaschen und Gesamtvolumen', 'proportional', 'umgekehrt proportional', 'unabhängig'],
        ['Anzahl Personen und Kuchenstücke pro Person bei festem Kuchen', 'umgekehrt proportional', 'proportional', 'unabhängig'],
        ['Menge und Preis bei festem Stückpreis', 'proportional', 'umgekehrt proportional', 'unabhängig'],
      ][i % 6];
      return buildQuestion(
        examples[0],
        'Welche Zuordnung beschreibt die Situation?',
        examples[1],
        [examples[2], examples[3]],
        'Prüfe, ob beide Größen gemeinsam wachsen oder ob eine bei größerer anderer kleiner wird.',
        `${examples[0]} ist ${examples[1]}.`,
        i,
      );
    }
    if (item.includes('Gemischt')) {
      if (i % 2 === 0) {
        const workers = i + 2;
        return numericQuestion(
          `${workers} Personen brauchen 12 Tage. Wie lange brauchen ${workers * 2} Personen?`,
          6,
          ' Tage',
          'Bei doppelter Personenanzahl halbiert sich die Zeit.',
          `${workers} · 12 ÷ ${workers * 2} = 6 Tage.`,
          i,
          2,
        );
      }
      const quantity = i + 2;
      const target = quantity + 2;
      return numericQuestion(
        `${quantity} m Stoff kosten ${quantity * 5} €. Was kosten ${target} m?`,
        target * 5,
        ' €',
        'Bei festem Meterpreis ist die Zuordnung proportional.',
        `Der Meterpreis beträgt 5 €. ${target} · 5 € = ${target * 5} €.`,
        i,
        5,
      );
    }
    return numericQuestion(
      `${count} Hefte kosten ${count * unit} €. Preis für ${count + 2}?`,
      (count + 2) * unit,
      ' €',
      'Berechne zuerst den Stückpreis, danach den Preis für die neue Anzahl.',
      `Stückpreis ${unit} €. ${count + 2} · ${unit} = ${(count + 2) * unit} €.`,
      i,
      unit,
    );
  }
  return generateTopicQuestion('Kopfrechnen', 'Addieren', i);
}

export function questionCount(category: string, item: string): number {
  if (category === 'Funktion' && item.includes('Lineare Funktion')) return 56;
  if (category === 'Prozent' && item.includes('Grundwert')) return 28;
  if (category === 'Fläche' && item.includes('Pythagoras')) return 45;
  if (category === 'Bruch' && item.includes('Teilbarkeit')) return 23;
  if (category === 'Gleichung' && item.includes('Formeln umstellen')) return 23;
  if (category === 'Kopfrechnen' && item.includes('Subtrahieren')) return 12;
  if (category === 'Kopfrechnen' && item.includes('Multiplizieren')) return 7;
  if (category === 'Wahrscheinlichkeit' && item.includes('Kombinieren')) return 15;
  if (category === 'Fläche' && item.includes('Trapez')) return 13;
  if (category === 'Körper' && item.includes('Oberflächeninhalt')) return 12;
  return (category === 'Bruch' && item === 'Bruchregeln') ||
    (category === 'Körper' && item === 'Verschiedene Körper')
    ? 7
    : 6;
}

export interface GetQuestionsOptions {
  difficulty?: TaskDifficulty;
  seed?: number;
  count?: number;
}

const CORE_RICH_CATEGORIES = new Set(['Körper', 'Fläche', 'Bruch', 'Gleichung']);
const NON_EXERCISE_CATEGORIES = new Set(['Formelsammlung', 'Rechner']);

export function isRichCategory(category: string): boolean {
  return !NON_EXERCISE_CATEGORIES.has(category);
}

function generateExamMixRound(
  difficulty: TaskDifficulty,
  seed: number,
  count: number,
): MathQuestion[] {
  const eligible = catalog.filter(
    (c) => !NON_EXERCISE_CATEGORIES.has(c.name) && c.name !== 'Prüfungsgrundlagen',
  );
  const rng = createRng(`Prüfungsgrundlagen::mix::${difficulty}::${seed}`);
  const result: MathQuestion[] = [];
  const seenKeys = new Set<string>();
  let pool = rng.shuffle(eligible);

  for (let i = 0; i < count; i++) {
    if (pool.length === 0) {
      pool = rng.shuffle(eligible);
    }
    const cat = pool.pop()!;
    const sub = rng.pick(cat.items);
    let picked: MathQuestion | null = null;
    for (let attempt = 0; attempt < 5; attempt++) {
      const subSeed = ((seed + i * 7919 + attempt * 104729) & 0x7fffffff) || 1;
      const [candidate] = getQuestions(cat.name, sub, {difficulty, seed: subSeed, count: 1});
      if (!candidate) continue;
      const key = `${candidate.expression}::${candidate.story ?? ''}::${candidate.prompt}`;
      picked = candidate;
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        break;
      }
    }
    if (picked) {
      result.push(picked);
    }
  }
  return result;
}

export function getQuestions(
  category: string,
  item: string,
  options?: GetQuestionsOptions,
): MathQuestion[] {
  const difficulty: TaskDifficulty = options?.difficulty ?? 'mittel';
  const seed = options?.seed ?? 0;

  if (CORE_RICH_CATEGORIES.has(category)) {
    const count = options?.count ?? Math.max(8, questionCount(category, item));
    const rng = createRng(`${category}::${item}::${difficulty}::${seed}`);
    if (category === 'Körper') return generateKoerperRound(item, difficulty, rng, count);
    if (category === 'Fläche') return generateFlaecheRound(item, difficulty, rng, count);
    if (category === 'Bruch') return generateBruchRound(item, difficulty, rng, count);
    if (category === 'Gleichung') return generateGleichungRound(item, difficulty, rng, count);
  }

  // Keep seed === 0 deterministic for legacy saved ClassTest references & grading.
  if (seed > 0) {
    const count = options?.count ?? Math.max(8, questionCount(category, item));
    if (category === 'Prüfungsgrundlagen') {
      return generateExamMixRound(difficulty, seed, count);
    }
    const rng = createRng(`${category}::${item}::${difficulty}::${seed}`);
    return generateGeneralRound(category, item, difficulty, rng, count);
  }

  const baseCount = options?.count ?? questionCount(category, item);
  return Array.from({length: baseCount}, (_, index) =>
    generateTopicQuestion(category, item, index),
  );
}

export function questionFingerprint(q: MathQuestion): string {
  return `${q.expression}::${q.story ?? ''}::${q.prompt}`;
}

export function getSingleRandomQuestion(
  category: string,
  item: string,
  options?: {
    difficulty?: TaskDifficulty;
    excludeKeys?: ReadonlySet<string> | readonly string[];
  },
): MathQuestion {
  const difficulty: TaskDifficulty = options?.difficulty ?? 'mittel';
  const excluded =
    options?.excludeKeys instanceof Set
      ? options.excludeKeys
      : new Set(options?.excludeKeys ?? []);

  let last: MathQuestion | null = null;
  let lastSeed = 0;
  for (let attempt = 0; attempt < 10; attempt++) {
    lastSeed = createRandomSeed(lastSeed);
    const batch = getQuestions(category, item, {difficulty, seed: lastSeed, count: 3});
    for (const candidate of batch) {
      last = candidate;
      if (!excluded.has(questionFingerprint(candidate))) {
        return candidate;
      }
    }
  }
  return last ?? getQuestions(category, item, {difficulty, seed: createRandomSeed(), count: 1})[0];
}
