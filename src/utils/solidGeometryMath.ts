import type {SolidDimensions, SolidKind} from '../types/math';

export type SemanticAccent = 'indigo' | 'accent' | 'emerald' | 'amber';

export interface SolidSliderConfig {
  key: 'a' | 'b' | 'h' | 'r' | 'R';
  symbol: string;
  label: string;
  min: number;
  max: number;
  step: number;
  color: SemanticAccent;
}

export interface SolidDefinition {
  kind: SolidKind;
  name: string;
  shortName: string;
  group: 'Grundkörper' | 'Prismen & Pyramiden' | 'Rundkörper & Stümpfe' | 'Verbundkörper';
  summary: string;
  vertices: number;
  edges: number;
  faces: number;
  selectableFaces: number;
  isPolyhedron: boolean;
  foldable: boolean;
  unfoldNote?: string;
  defaults: Required<Pick<SolidDimensions, 'unit'>> & Omit<SolidDimensions, 'unit'>;
  sliders: SolidSliderConfig[];
}

export interface FormulaRow {
  symbol: string;
  title: string;
  formula: string;
  substituted: string;
  result: string;
  exactPi?: string;
  accent: SemanticAccent;
}

export interface SolidMetrics {
  baseArea: number;
  lateralArea: number | null;
  surfaceArea: number;
  volume: number;
  slantHeight?: number;
  formulas: FormulaRow[];
}

export const SOLID_DEFINITIONS: Record<SolidKind, SolidDefinition> = {
  cube: {
    kind: 'cube',
    name: 'Würfel',
    shortName: 'Würfel',
    group: 'Grundkörper',
    summary: 'Sechs gleich große quadratische Flächen und zwölf gleich lange Kanten.',
    vertices: 8,
    edges: 12,
    faces: 6,
    selectableFaces: 6,
    isPolyhedron: true,
    foldable: true,
    defaults: {a: 4, unit: 'cm'},
    sliders: [
      {key: 'a', symbol: 'a', label: 'Kantenlänge', min: 1, max: 10, step: 0.5, color: 'indigo'},
    ],
  },
  cuboid: {
    kind: 'cuboid',
    name: 'Quader',
    shortName: 'Quader',
    group: 'Grundkörper',
    summary: 'Drei Paare gegenüberliegender, kongruenter Rechtecke.',
    vertices: 8,
    edges: 12,
    faces: 6,
    selectableFaces: 6,
    isPolyhedron: true,
    foldable: true,
    defaults: {a: 5, b: 3, h: 4, unit: 'cm'},
    sliders: [
      {key: 'a', symbol: 'a', label: 'Länge', min: 1, max: 10, step: 0.5, color: 'indigo'},
      {key: 'b', symbol: 'b', label: 'Breite', min: 1, max: 10, step: 0.5, color: 'emerald'},
      {key: 'h', symbol: 'h', label: 'Höhe', min: 1, max: 10, step: 0.5, color: 'accent'},
    ],
  },
  triangularPrism: {
    kind: 'triangularPrism',
    name: 'Dreiecksprisma',
    shortName: '3-Eck-Prisma',
    group: 'Prismen & Pyramiden',
    summary: 'Gleichseitiges Dreieck als Grund- und Deckfläche, drei Rechtecke als Mantel.',
    vertices: 6,
    edges: 9,
    faces: 5,
    selectableFaces: 5,
    isPolyhedron: true,
    foldable: true,
    defaults: {a: 4, h: 5, unit: 'cm'},
    sliders: [
      {key: 'a', symbol: 'a', label: 'Grundkante', min: 1.5, max: 10, step: 0.5, color: 'indigo'},
      {key: 'h', symbol: 'h', label: 'Körperhöhe', min: 1.5, max: 10, step: 0.5, color: 'accent'},
    ],
  },
  pentagonalPrism: {
    kind: 'pentagonalPrism',
    name: 'Fünfeckprisma',
    shortName: '5-Eck-Prisma',
    group: 'Prismen & Pyramiden',
    summary: 'Regelmäßiges Fünfeck oben und unten mit fünf rechteckigen Seitenflächen.',
    vertices: 10,
    edges: 15,
    faces: 7,
    selectableFaces: 7,
    isPolyhedron: true,
    foldable: true,
    defaults: {a: 3, h: 5, unit: 'cm'},
    sliders: [
      {key: 'a', symbol: 'a', label: 'Grundkante', min: 1.5, max: 8, step: 0.5, color: 'indigo'},
      {key: 'h', symbol: 'h', label: 'Körperhöhe', min: 1.5, max: 10, step: 0.5, color: 'accent'},
    ],
  },
  hexagonalPrism: {
    kind: 'hexagonalPrism',
    name: 'Sechseckprisma',
    shortName: '6-Eck-Prisma',
    group: 'Prismen & Pyramiden',
    summary: 'Regelmäßiges Sechseck als Grund- und Deckfläche, sechs Seitenrechtecke.',
    vertices: 12,
    edges: 18,
    faces: 8,
    selectableFaces: 8,
    isPolyhedron: true,
    foldable: true,
    defaults: {a: 3, h: 5, unit: 'cm'},
    sliders: [
      {key: 'a', symbol: 'a', label: 'Grundkante', min: 1.5, max: 8, step: 0.5, color: 'indigo'},
      {key: 'h', symbol: 'h', label: 'Körperhöhe', min: 1.5, max: 10, step: 0.5, color: 'accent'},
    ],
  },
  tetrahedron: {
    kind: 'tetrahedron',
    name: 'Tetraeder',
    shortName: 'Tetraeder',
    group: 'Prismen & Pyramiden',
    summary: 'Regelmäßige dreiseitige Pyramide aus vier gleichseitigen Dreiecken.',
    vertices: 4,
    edges: 6,
    faces: 4,
    selectableFaces: 4,
    isPolyhedron: true,
    foldable: true,
    defaults: {a: 5, unit: 'cm'},
    sliders: [
      {key: 'a', symbol: 'a', label: 'Kantenlänge', min: 2, max: 10, step: 0.5, color: 'indigo'},
    ],
  },
  squarePyramid: {
    kind: 'squarePyramid',
    name: 'Quadratische Pyramide',
    shortName: 'Pyramide',
    group: 'Prismen & Pyramiden',
    summary: 'Rechteckige oder quadratische Grundfläche mit vier dreieckigen Seitenflächen.',
    vertices: 5,
    edges: 8,
    faces: 5,
    selectableFaces: 5,
    isPolyhedron: true,
    foldable: true,
    defaults: {a: 4, b: 4, h: 6, unit: 'cm'},
    sliders: [
      {key: 'a', symbol: 'a', label: 'Grundkante a', min: 1.5, max: 10, step: 0.5, color: 'indigo'},
      {key: 'h', symbol: 'h', label: 'Körperhöhe h', min: 1.5, max: 10, step: 0.5, color: 'accent'},
    ],
  },
  cylinder: {
    kind: 'cylinder',
    name: 'Zylinder',
    shortName: 'Zylinder',
    group: 'Rundkörper & Stümpfe',
    summary: 'Zwei parallele Kreisflächen und ein abrollbarer rechteckiger Mantel.',
    vertices: 0,
    edges: 2,
    faces: 3,
    selectableFaces: 3,
    isPolyhedron: false,
    foldable: true,
    defaults: {r: 2.5, h: 5, unit: 'cm'},
    sliders: [
      {key: 'r', symbol: 'r', label: 'Radius', min: 1, max: 7, step: 0.5, color: 'emerald'},
      {key: 'h', symbol: 'h', label: 'Höhe', min: 1.5, max: 10, step: 0.5, color: 'accent'},
    ],
  },
  cone: {
    kind: 'cone',
    name: 'Kegel',
    shortName: 'Kegel',
    group: 'Rundkörper & Stümpfe',
    summary: 'Kreisförmige Grundfläche und ein zu einer Spitze laufender Mantel.',
    vertices: 1,
    edges: 1,
    faces: 2,
    selectableFaces: 2,
    isPolyhedron: false,
    foldable: true,
    defaults: {r: 3, h: 5, unit: 'cm'},
    sliders: [
      {key: 'r', symbol: 'r', label: 'Radius', min: 1, max: 7, step: 0.5, color: 'emerald'},
      {key: 'h', symbol: 'h', label: 'Höhe', min: 1.5, max: 10, step: 0.5, color: 'accent'},
    ],
  },
  coneFrustum: {
    kind: 'coneFrustum',
    name: 'Kegelstumpf',
    shortName: 'Kegelstumpf',
    group: 'Rundkörper & Stümpfe',
    summary: 'Abgeschnittener Kegel mit großem Grundradius R und kleinerem Deckradius r.',
    vertices: 0,
    edges: 2,
    faces: 3,
    selectableFaces: 3,
    isPolyhedron: false,
    foldable: false,
    unfoldNote: 'Ein Kegelstumpf-Mantel bildet einen gekrümmten Kreisring-Ausschnitt. Nutze Röntgen, um R, r, h und s im Inneren zu sehen.',
    defaults: {R: 4, r: 2, h: 4, unit: 'cm'},
    sliders: [
      {key: 'R', symbol: 'R', label: 'Grundradius R', min: 2, max: 9, step: 0.5, color: 'emerald'},
      {key: 'r', symbol: 'r', label: 'Deckradius r', min: 0.5, max: 7.5, step: 0.5, color: 'indigo'},
      {key: 'h', symbol: 'h', label: 'Höhe h', min: 1.5, max: 10, step: 0.5, color: 'accent'},
    ],
  },
  pyramidFrustum: {
    kind: 'pyramidFrustum',
    name: 'Pyramidenstumpf',
    shortName: 'Pyram.-Stumpf',
    group: 'Rundkörper & Stümpfe',
    summary: 'Quadratische Pyramide mit parallel abgeschnittener Spitze und vier Trapezen.',
    vertices: 8,
    edges: 12,
    faces: 6,
    selectableFaces: 6,
    isPolyhedron: true,
    foldable: false,
    unfoldNote: 'Nutze den Röntgen-Modus, um die innere Höhe h und die Trapez-Seitenhöhe hₛ direkt zu vergleichen.',
    defaults: {a: 5, b: 2.5, h: 4, unit: 'cm'},
    sliders: [
      {key: 'a', symbol: 'a', label: 'Grundkante a', min: 2.5, max: 10, step: 0.5, color: 'emerald'},
      {key: 'b', symbol: 'b', label: 'Deckkante b', min: 1, max: 8.5, step: 0.5, color: 'indigo'},
      {key: 'h', symbol: 'h', label: 'Höhe h', min: 1.5, max: 10, step: 0.5, color: 'accent'},
    ],
  },
  sphere: {
    kind: 'sphere',
    name: 'Kugel',
    shortName: 'Kugel',
    group: 'Rundkörper & Stümpfe',
    summary: 'Alle Punkte der Oberfläche haben denselben Abstand r zum Mittelpunkt.',
    vertices: 0,
    edges: 0,
    faces: 1,
    selectableFaces: 1,
    isPolyhedron: false,
    foldable: false,
    unfoldNote: 'Eine Kugel ist doppelt gekrümmt und lässt sich nicht verzerrungsfrei zu einem ebenen Netz auffalten.',
    defaults: {r: 3, unit: 'cm'},
    sliders: [
      {key: 'r', symbol: 'r', label: 'Radius', min: 1, max: 8, step: 0.5, color: 'emerald'},
    ],
  },
  doubleCube: {
    kind: 'doubleCube',
    name: 'Doppelwürfel',
    shortName: 'Doppelwürfel',
    group: 'Verbundkörper',
    summary: 'Zwei verbundene Würfel mit gemeinsamer Nahtfläche im Inneren.',
    vertices: 12,
    edges: 20,
    faces: 10,
    selectableFaces: 10,
    isPolyhedron: true,
    foldable: false,
    unfoldNote: 'Im Röntgen-Modus siehst du die orange markierte Nahtfläche – sie zählt beim Volumen mit, aber nicht zur Oberfläche.',
    defaults: {a: 3, unit: 'cm'},
    sliders: [
      {key: 'a', symbol: 'a', label: 'Würfelkante a', min: 1, max: 8, step: 0.5, color: 'indigo'},
    ],
  },
  lComposite: {
    kind: 'lComposite',
    name: 'L-Körper (3 Würfel)',
    shortName: 'L-Körper',
    group: 'Verbundkörper',
    summary: 'Zusammengesetzter Körper aus drei gleich großen Würfeln in L-Form.',
    vertices: 16,
    edges: 24,
    faces: 14,
    selectableFaces: 14,
    isPolyhedron: true,
    foldable: false,
    unfoldNote: 'Im Röntgen-Modus sind die zwei inneren Trennflächen sichtbar – so lässt sich V = 3 · a³ leicht erkennen.',
    defaults: {a: 2.5, unit: 'cm'},
    sliders: [
      {key: 'a', symbol: 'a', label: 'Einheitskante a', min: 1, max: 6, step: 0.5, color: 'indigo'},
    ],
  },
};

export const SOLID_ORDER: SolidKind[] = [
  'cube',
  'cuboid',
  'triangularPrism',
  'pentagonalPrism',
  'hexagonalPrism',
  'tetrahedron',
  'squarePyramid',
  'cylinder',
  'cone',
  'coneFrustum',
  'pyramidFrustum',
  'sphere',
  'doubleCube',
  'lComposite',
];

export function formatNum(n: number, decimals = 2): string {
  const rounded = Number(n.toFixed(decimals));
  if (Math.abs(rounded) < 1e-9) return '0';
  return rounded.toString().replace('.', ',');
}

export function clampSolidDimensions(
  solid: SolidKind,
  input: SolidDimensions,
): SolidDimensions {
  const def = SOLID_DEFINITIONS[solid];
  const merged: SolidDimensions = {
    ...def.defaults,
    ...input,
    unit: input.unit ?? def.defaults.unit,
  };

  if (solid === 'coneFrustum') {
    const R = Math.max(1.5, merged.R ?? 4);
    const r = Math.min(R - 0.5, Math.max(0.5, merged.r ?? 2));
    merged.R = R;
    merged.r = r;
  } else if (solid === 'pyramidFrustum') {
    const a = Math.max(2, merged.a ?? 5);
    const b = Math.min(a - 0.5, Math.max(0.5, merged.b ?? 2.5));
    merged.a = a;
    merged.b = b;
  }

  return merged;
}

function regularPolygonArea(n: number, side: number): number {
  return (n * side * side) / (4 * Math.tan(Math.PI / n));
}

export function computeSolidMetrics(
  solid: SolidKind,
  rawDims: SolidDimensions,
): SolidMetrics {
  const d = clampSolidDimensions(solid, rawDims);
  const u = d.unit ?? 'cm';
  const u2 = u === 'E' ? 'FE' : `${u}²`;
  const u3 = u === 'E' ? 'VE' : `${u}³`;

  switch (solid) {
    case 'cube': {
      const a = d.a ?? 4;
      const G = a * a;
      const M = 4 * G;
      const O = 6 * G;
      const V = a * a * a;
      return {
        baseArea: G,
        lateralArea: M,
        surfaceArea: O,
        volume: V,
        formulas: [
          {
            symbol: 'G',
            title: 'Grundfläche',
            formula: 'G = a²',
            substituted: `${formatNum(a)}²`,
            result: `${formatNum(G)} ${u2}`,
            accent: 'emerald',
          },
          {
            symbol: 'O',
            title: 'Oberfläche',
            formula: 'O = 6 · a²',
            substituted: `6 · ${formatNum(a)}²`,
            result: `${formatNum(O)} ${u2}`,
            accent: 'indigo',
          },
          {
            symbol: 'V',
            title: 'Volumen',
            formula: 'V = a³',
            substituted: `${formatNum(a)}³`,
            result: `${formatNum(V)} ${u3}`,
            accent: 'accent',
          },
        ],
      };
    }

    case 'cuboid': {
      const a = d.a ?? 5;
      const b = d.b ?? 3;
      const h = d.h ?? 4;
      const G = a * b;
      const M = 2 * (a + b) * h;
      const O = 2 * (a * b + a * h + b * h);
      const V = a * b * h;
      return {
        baseArea: G,
        lateralArea: M,
        surfaceArea: O,
        volume: V,
        formulas: [
          {
            symbol: 'G',
            title: 'Grundfläche',
            formula: 'G = a · b',
            substituted: `${formatNum(a)} · ${formatNum(b)}`,
            result: `${formatNum(G)} ${u2}`,
            accent: 'emerald',
          },
          {
            symbol: 'M',
            title: 'Mantelfläche',
            formula: 'M = 2 · (a + b) · h',
            substituted: `2 · (${formatNum(a)} + ${formatNum(b)}) · ${formatNum(h)}`,
            result: `${formatNum(M)} ${u2}`,
            accent: 'amber',
          },
          {
            symbol: 'O',
            title: 'Oberfläche',
            formula: 'O = 2 · (ab + ah + bh)',
            substituted: `2 · (${formatNum(a * b)} + ${formatNum(a * h)} + ${formatNum(b * h)})`,
            result: `${formatNum(O)} ${u2}`,
            accent: 'indigo',
          },
          {
            symbol: 'V',
            title: 'Volumen',
            formula: 'V = a · b · h',
            substituted: `${formatNum(a)} · ${formatNum(b)} · ${formatNum(h)}`,
            result: `${formatNum(V)} ${u3}`,
            accent: 'accent',
          },
        ],
      };
    }

    case 'triangularPrism':
    case 'pentagonalPrism':
    case 'hexagonalPrism': {
      const n = solid === 'triangularPrism' ? 3 : solid === 'pentagonalPrism' ? 5 : 6;
      const a = d.a ?? 4;
      const h = d.h ?? 5;
      const G = regularPolygonArea(n, a);
      const M = n * a * h;
      const O = 2 * G + M;
      const V = G * h;
      const baseFormula =
        n === 3
          ? 'G = (√3 / 4) · a²'
          : n === 6
            ? 'G = (3√3 / 2) · a²'
            : 'G = (5 / (4·tan 36°)) · a²';
      return {
        baseArea: G,
        lateralArea: M,
        surfaceArea: O,
        volume: V,
        formulas: [
          {
            symbol: 'G',
            title: `Grundfläche (${n}-Eck)`,
            formula: baseFormula,
            substituted: `a = ${formatNum(a)} ${u}`,
            result: `${formatNum(G)} ${u2}`,
            accent: 'emerald',
          },
          {
            symbol: 'M',
            title: 'Mantelfläche',
            formula: `M = ${n} · a · h`,
            substituted: `${n} · ${formatNum(a)} · ${formatNum(h)}`,
            result: `${formatNum(M)} ${u2}`,
            accent: 'amber',
          },
          {
            symbol: 'O',
            title: 'Oberfläche',
            formula: 'O = 2 · G + M',
            substituted: `2 · ${formatNum(G)} + ${formatNum(M)}`,
            result: `${formatNum(O)} ${u2}`,
            accent: 'indigo',
          },
          {
            symbol: 'V',
            title: 'Volumen',
            formula: 'V = G · h',
            substituted: `${formatNum(G)} · ${formatNum(h)}`,
            result: `${formatNum(V)} ${u3}`,
            accent: 'accent',
          },
        ],
      };
    }

    case 'tetrahedron': {
      const a = d.a ?? 5;
      const h = a * Math.sqrt(2 / 3);
      const G = (Math.sqrt(3) / 4) * a * a;
      const O = Math.sqrt(3) * a * a;
      const V = (a ** 3 * Math.sqrt(2)) / 12;
      return {
        baseArea: G,
        lateralArea: 3 * G,
        surfaceArea: O,
        volume: V,
        slantHeight: (a * Math.sqrt(3)) / 2,
        formulas: [
          {
            symbol: 'h',
            title: 'Körperhöhe',
            formula: 'h = a · √(2/3)',
            substituted: `${formatNum(a)} · 0,816`,
            result: `${formatNum(h)} ${u}`,
            accent: 'amber',
          },
          {
            symbol: 'G',
            title: 'Grundfläche',
            formula: 'G = (√3 / 4) · a²',
            substituted: `0,433 · ${formatNum(a)}²`,
            result: `${formatNum(G)} ${u2}`,
            accent: 'emerald',
          },
          {
            symbol: 'O',
            title: 'Oberfläche',
            formula: 'O = 4 · G = √3 · a²',
            substituted: `√3 · ${formatNum(a)}²`,
            result: `${formatNum(O)} ${u2}`,
            accent: 'indigo',
          },
          {
            symbol: 'V',
            title: 'Volumen',
            formula: 'V = ⅓ · G · h',
            substituted: `⅓ · ${formatNum(G)} · ${formatNum(h)}`,
            result: `${formatNum(V)} ${u3}`,
            accent: 'accent',
          },
        ],
      };
    }

    case 'squarePyramid': {
      const a = d.a ?? 4;
      const b = d.b ?? a;
      const h = d.h ?? 6;
      const G = a * b;
      const hsA = Math.sqrt(h * h + (b / 2) ** 2);
      const hsB = Math.sqrt(h * h + (a / 2) ** 2);
      const isSquare = Math.abs(a - b) < 1e-6;
      const M = isSquare ? 2 * a * hsA : a * hsA + b * hsB;
      const O = G + M;
      const V = (G * h) / 3;
      return {
        baseArea: G,
        lateralArea: M,
        surfaceArea: O,
        volume: V,
        slantHeight: hsA,
        formulas: [
          {
            symbol: 'G',
            title: 'Grundfläche',
            formula: isSquare ? 'G = a²' : 'G = a · b',
            substituted: isSquare ? `${formatNum(a)}²` : `${formatNum(a)} · ${formatNum(b)}`,
            result: `${formatNum(G)} ${u2}`,
            accent: 'emerald',
          },
          {
            symbol: 'hₛ',
            title: 'Seitenhöhe',
            formula: 'hₛ = √(h² + (a/2)²)',
            substituted: `√(${formatNum(h)}² + ${formatNum(b / 2)}²)`,
            result: `${formatNum(hsA)} ${u}`,
            accent: 'amber',
          },
          {
            symbol: 'O',
            title: 'Oberfläche',
            formula: isSquare ? 'O = a² + 2 · a · hₛ' : 'O = G + M',
            substituted: `${formatNum(G)} + ${formatNum(M)}`,
            result: `${formatNum(O)} ${u2}`,
            accent: 'indigo',
          },
          {
            symbol: 'V',
            title: 'Volumen',
            formula: 'V = ⅓ · G · h',
            substituted: `⅓ · ${formatNum(G)} · ${formatNum(h)}`,
            result: `${formatNum(V)} ${u3}`,
            accent: 'accent',
          },
        ],
      };
    }

    case 'cylinder': {
      const r = d.r ?? 2.5;
      const h = d.h ?? 5;
      const gPi = r * r;
      const mPi = 2 * r * h;
      const oPi = 2 * gPi + mPi;
      const vPi = r * r * h;
      return {
        baseArea: gPi * Math.PI,
        lateralArea: mPi * Math.PI,
        surfaceArea: oPi * Math.PI,
        volume: vPi * Math.PI,
        formulas: [
          {
            symbol: 'G',
            title: 'Grundfläche',
            formula: 'G = π · r²',
            substituted: `π · ${formatNum(r)}²`,
            result: `≈ ${formatNum(gPi * Math.PI)} ${u2}`,
            exactPi: `${formatNum(gPi)}π ${u2}`,
            accent: 'emerald',
          },
          {
            symbol: 'M',
            title: 'Mantelfläche',
            formula: 'M = 2 · π · r · h',
            substituted: `2 · π · ${formatNum(r)} · ${formatNum(h)}`,
            result: `≈ ${formatNum(mPi * Math.PI)} ${u2}`,
            exactPi: `${formatNum(mPi)}π ${u2}`,
            accent: 'amber',
          },
          {
            symbol: 'O',
            title: 'Oberfläche',
            formula: 'O = 2 · G + M',
            substituted: `2 · ${formatNum(gPi)}π + ${formatNum(mPi)}π`,
            result: `≈ ${formatNum(oPi * Math.PI)} ${u2}`,
            exactPi: `${formatNum(oPi)}π ${u2}`,
            accent: 'indigo',
          },
          {
            symbol: 'V',
            title: 'Volumen',
            formula: 'V = π · r² · h',
            substituted: `π · ${formatNum(r)}² · ${formatNum(h)}`,
            result: `≈ ${formatNum(vPi * Math.PI)} ${u3}`,
            exactPi: `${formatNum(vPi)}π ${u3}`,
            accent: 'accent',
          },
        ],
      };
    }

    case 'cone': {
      const r = d.r ?? 3;
      const h = d.h ?? 5;
      const s = Math.sqrt(r * r + h * h);
      const gPi = r * r;
      const mPi = r * s;
      const oPi = gPi + mPi;
      const vPi = (r * r * h) / 3;
      return {
        baseArea: gPi * Math.PI,
        lateralArea: mPi * Math.PI,
        surfaceArea: oPi * Math.PI,
        volume: vPi * Math.PI,
        slantHeight: s,
        formulas: [
          {
            symbol: 's',
            title: 'Mantellinie',
            formula: 's = √(r² + h²)',
            substituted: `√(${formatNum(r)}² + ${formatNum(h)}²)`,
            result: `${formatNum(s)} ${u}`,
            accent: 'amber',
          },
          {
            symbol: 'G',
            title: 'Grundfläche',
            formula: 'G = π · r²',
            substituted: `π · ${formatNum(r)}²`,
            result: `≈ ${formatNum(gPi * Math.PI)} ${u2}`,
            exactPi: `${formatNum(gPi)}π ${u2}`,
            accent: 'emerald',
          },
          {
            symbol: 'O',
            title: 'Oberfläche',
            formula: 'O = π · r · (r + s)',
            substituted: `π · ${formatNum(r)} · (${formatNum(r)} + ${formatNum(s)})`,
            result: `≈ ${formatNum(oPi * Math.PI)} ${u2}`,
            exactPi: `${formatNum(oPi)}π ${u2}`,
            accent: 'indigo',
          },
          {
            symbol: 'V',
            title: 'Volumen',
            formula: 'V = ⅓ · π · r² · h',
            substituted: `⅓ · π · ${formatNum(r)}² · ${formatNum(h)}`,
            result: `≈ ${formatNum(vPi * Math.PI)} ${u3}`,
            exactPi: `${formatNum(vPi)}π ${u3}`,
            accent: 'accent',
          },
        ],
      };
    }

    case 'coneFrustum': {
      const R = d.R ?? 4;
      const r = d.r ?? 2;
      const h = d.h ?? 4;
      const s = Math.sqrt((R - r) ** 2 + h * h);
      const mPi = s * (R + r);
      const oPi = R * R + r * r + mPi;
      const vPi = (h / 3) * (R * R + R * r + r * r);
      return {
        baseArea: Math.PI * R * R,
        lateralArea: mPi * Math.PI,
        surfaceArea: oPi * Math.PI,
        volume: vPi * Math.PI,
        slantHeight: s,
        formulas: [
          {
            symbol: 's',
            title: 'Mantellinie',
            formula: 's = √((R − r)² + h²)',
            substituted: `√(${formatNum(R - r)}² + ${formatNum(h)}²)`,
            result: `${formatNum(s)} ${u}`,
            accent: 'amber',
          },
          {
            symbol: 'M',
            title: 'Mantelfläche',
            formula: 'M = π · s · (R + r)',
            substituted: `π · ${formatNum(s)} · (${formatNum(R)} + ${formatNum(r)})`,
            result: `≈ ${formatNum(mPi * Math.PI)} ${u2}`,
            exactPi: `${formatNum(mPi)}π ${u2}`,
            accent: 'emerald',
          },
          {
            symbol: 'O',
            title: 'Oberfläche',
            formula: 'O = π·R² + π·r² + M',
            substituted: `(${formatNum(R * R)} + ${formatNum(r * r)} + ${formatNum(mPi)})π`,
            result: `≈ ${formatNum(oPi * Math.PI)} ${u2}`,
            exactPi: `${formatNum(oPi)}π ${u2}`,
            accent: 'indigo',
          },
          {
            symbol: 'V',
            title: 'Volumen',
            formula: 'V = (h/3)·π·(R² + Rr + r²)',
            substituted: `(${formatNum(h)}/3)·π·(${formatNum(R * R + R * r + r * r)})`,
            result: `≈ ${formatNum(vPi * Math.PI)} ${u3}`,
            exactPi: `${formatNum(vPi)}π ${u3}`,
            accent: 'accent',
          },
        ],
      };
    }

    case 'pyramidFrustum': {
      const a = d.a ?? 5;
      const b = d.b ?? 2.5;
      const h = d.h ?? 4;
      const hs = Math.sqrt(h * h + ((a - b) / 2) ** 2);
      const G1 = a * a;
      const G2 = b * b;
      const M = 2 * (a + b) * hs;
      const O = G1 + G2 + M;
      const V = (h / 3) * (G1 + a * b + G2);
      return {
        baseArea: G1,
        lateralArea: M,
        surfaceArea: O,
        volume: V,
        slantHeight: hs,
        formulas: [
          {
            symbol: 'hₛ',
            title: 'Seitenhöhe',
            formula: 'hₛ = √(h² + ((a − b)/2)²)',
            substituted: `√(${formatNum(h)}² + ${formatNum((a - b) / 2)}²)`,
            result: `${formatNum(hs)} ${u}`,
            accent: 'amber',
          },
          {
            symbol: 'M',
            title: 'Mantelfläche',
            formula: 'M = 2 · (a + b) · hₛ',
            substituted: `2 · (${formatNum(a)} + ${formatNum(b)}) · ${formatNum(hs)}`,
            result: `${formatNum(M)} ${u2}`,
            accent: 'emerald',
          },
          {
            symbol: 'O',
            title: 'Oberfläche',
            formula: 'O = a² + b² + M',
            substituted: `${formatNum(G1)} + ${formatNum(G2)} + ${formatNum(M)}`,
            result: `${formatNum(O)} ${u2}`,
            accent: 'indigo',
          },
          {
            symbol: 'V',
            title: 'Volumen',
            formula: 'V = (h/3)·(a² + ab + b²)',
            substituted: `(${formatNum(h)}/3)·(${formatNum(G1 + a * b + G2)})`,
            result: `${formatNum(V)} ${u3}`,
            accent: 'accent',
          },
        ],
      };
    }

    case 'sphere': {
      const r = d.r ?? 3;
      const oPi = 4 * r * r;
      const vPi = (4 / 3) * r ** 3;
      return {
        baseArea: Math.PI * r * r,
        lateralArea: null,
        surfaceArea: oPi * Math.PI,
        volume: vPi * Math.PI,
        formulas: [
          {
            symbol: 'd',
            title: 'Durchmesser',
            formula: 'd = 2 · r',
            substituted: `2 · ${formatNum(r)}`,
            result: `${formatNum(2 * r)} ${u}`,
            accent: 'emerald',
          },
          {
            symbol: 'O',
            title: 'Oberfläche',
            formula: 'O = 4 · π · r²',
            substituted: `4 · π · ${formatNum(r)}²`,
            result: `≈ ${formatNum(oPi * Math.PI)} ${u2}`,
            exactPi: `${formatNum(oPi)}π ${u2}`,
            accent: 'indigo',
          },
          {
            symbol: 'V',
            title: 'Volumen',
            formula: 'V = ⁴⁄₃ · π · r³',
            substituted: `⁴⁄₃ · π · ${formatNum(r)}³`,
            result: `≈ ${formatNum(vPi * Math.PI)} ${u3}`,
            exactPi: `${formatNum(vPi)}π ${u3}`,
            accent: 'accent',
          },
        ],
      };
    }

    case 'doubleCube': {
      const a = d.a ?? 3;
      const G = 2 * a * a;
      const O = 10 * a * a; // 12 - 2 shared seam faces
      const V = 2 * a ** 3;
      return {
        baseArea: G,
        lateralArea: 6 * a * a,
        surfaceArea: O,
        volume: V,
        formulas: [
          {
            symbol: 'V₁',
            title: 'Einzelwürfel',
            formula: 'V₁ = a³',
            substituted: `${formatNum(a)}³`,
            result: `${formatNum(a ** 3)} ${u3}`,
            accent: 'emerald',
          },
          {
            symbol: 'O',
            title: 'Oberfläche (ohne Naht)',
            formula: 'O = 10 · a²',
            substituted: `10 · ${formatNum(a)}²`,
            result: `${formatNum(O)} ${u2}`,
            accent: 'indigo',
          },
          {
            symbol: 'V',
            title: 'Gesamtvolumen',
            formula: 'V = 2 · a³',
            substituted: `2 · ${formatNum(a)}³`,
            result: `${formatNum(V)} ${u3}`,
            accent: 'accent',
          },
        ],
      };
    }

    case 'lComposite': {
      const a = d.a ?? 2.5;
      const G = 2 * a * a;
      const O = 14 * a * a; // 3*6 - 4 shared inner faces
      const V = 3 * a ** 3;
      return {
        baseArea: G,
        lateralArea: null,
        surfaceArea: O,
        volume: V,
        formulas: [
          {
            symbol: 'V₁',
            title: 'Einzelwürfel',
            formula: 'V₁ = a³',
            substituted: `${formatNum(a)}³`,
            result: `${formatNum(a ** 3)} ${u3}`,
            accent: 'emerald',
          },
          {
            symbol: 'O',
            title: 'Außenfläche (14 Quadrate)',
            formula: 'O = 14 · a²',
            substituted: `14 · ${formatNum(a)}²`,
            result: `${formatNum(O)} ${u2}`,
            accent: 'indigo',
          },
          {
            symbol: 'V',
            title: 'Gesamtvolumen',
            formula: 'V = 3 · a³',
            substituted: `3 · ${formatNum(a)}³`,
            result: `${formatNum(V)} ${u3}`,
            accent: 'accent',
          },
        ],
      };
    }
  }
}
