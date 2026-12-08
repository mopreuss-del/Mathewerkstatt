import {useEffect, useMemo, useState} from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Eye,
  Grid3x3,
  Layers,
  Pause,
  Play,
  RotateCcw,
  Ruler,
  Trash2,
} from 'lucide-react';
import type {Solid3DSpec, SolidDimensions, SolidKind} from '../types/math';
import {
  clampSolidDimensions,
  computeSolidMetrics,
  formatNum,
  SOLID_DEFINITIONS,
  SOLID_ORDER,
  type SemanticAccent,
} from '../utils/solidGeometryMath';
import {Solid3DViewport, type CameraPreset} from './Solid3DViewport';
import {SolidSvgPreview} from './SolidSvgPreview';

interface SolidExplorerViewProps {
  initialSpec?: Solid3DSpec | null;
  backLabel?: string;
  onBack: () => void;
  onPracticeTopic?: (item: string) => void;
}

const SLIDER_ACCENT: Record<SemanticAccent, string> = {
  indigo: 'accent-indigo-math',
  accent: 'accent-accent',
  emerald: 'accent-emerald-ok',
  amber: 'accent-amber-hint',
};

const TEXT_ACCENT: Record<SemanticAccent, string> = {
  indigo: 'text-indigo-math',
  accent: 'text-accent',
  emerald: 'text-emerald-ok',
  amber: 'text-amber-hint',
};

const DOT_ACCENT: Record<SemanticAccent, string> = {
  indigo: 'bg-indigo-math',
  accent: 'bg-accent',
  emerald: 'bg-emerald-ok',
  amber: 'bg-amber-hint',
};

const SOLID_TO_TOPIC: Partial<Record<SolidKind, string>> = {
  cube: 'Bastelvorlage',
  cuboid: 'Quader',
  triangularPrism: 'Prisma',
  pentagonalPrism: 'Prisma',
  hexagonalPrism: 'Prisma',
  tetrahedron: 'Körper erkennen',
  squarePyramid: 'Pyramide',
  cylinder: 'Zylinder',
  cone: 'Kegel',
  coneFrustum: 'Pyramiden- und Kegelstumpf',
  pyramidFrustum: 'Pyramiden- und Kegelstumpf',
  sphere: 'Kugel',
  doubleCube: 'Zusammengesetzte Körper',
  lComposite: 'Zusammengesetzte Körper',
};

export function SolidExplorerView({
  initialSpec,
  backLabel = 'Übersicht',
  onBack,
  onPracticeTopic,
}: SolidExplorerViewProps) {
  const [solid, setSolid] = useState<SolidKind>(initialSpec?.solid ?? 'squarePyramid');
  const [dims, setDims] = useState<SolidDimensions>(() =>
    clampSolidDimensions(
      initialSpec?.solid ?? 'squarePyramid',
      initialSpec?.dimensions ?? SOLID_DEFINITIONS.squarePyramid.defaults,
    ),
  );
  const [xray, setXray] = useState<boolean>(Boolean(initialSpec?.initialXray));
  const [showDimensions, setShowDimensions] = useState<boolean>(true);
  const [unfold, setUnfold] = useState<number>(initialSpec?.initialUnfold ?? 0);
  const [isPlayingNet, setIsPlayingNet] = useState<boolean>(false);
  const [markedFaces, setMarkedFaces] = useState<number[]>([]);
  const [showUnitGrid, setShowUnitGrid] = useState<boolean>(Boolean(initialSpec?.unitGrid));
  const [dockExpanded, setDockExpanded] = useState<boolean>(true);
  const [cameraCommand, setCameraCommand] = useState<{
    preset: CameraPreset;
    seq: number;
  } | null>(null);

  // Sync if user jumped in from a new exercise card
  useEffect(() => {
    if (!initialSpec) return;
    setSolid(initialSpec.solid);
    // Drop static baseAreaLabel inside explorer so sliders always drive exact dimensions
    const cleanDims: SolidDimensions = {
      ...initialSpec.dimensions,
      baseAreaLabel: undefined,
    };
    setDims(clampSolidDimensions(initialSpec.solid, cleanDims));
    setXray(Boolean(initialSpec.initialXray));
    setShowDimensions(true);
    setUnfold(initialSpec.initialUnfold ?? 0);
    setIsPlayingNet(false);
    setMarkedFaces([]);
    setShowUnitGrid(Boolean(initialSpec.unitGrid));
    setCameraCommand((prev) => ({preset: 'iso', seq: (prev?.seq ?? 0) + 1}));
  }, [initialSpec]);

  const def = SOLID_DEFINITIONS[solid];
  const metrics = useMemo(() => computeSolidMetrics(solid, dims), [solid, dims]);

  const activeSpec: Solid3DSpec = useMemo(() => {
    const unitGridCount =
      solid === 'cube' && showUnitGrid
        ? Math.max(2, Math.min(8, Math.round(dims.a ?? 4)))
        : undefined;
    return {
      kind: 'solid3d',
      solid,
      dimensions: dims,
      label: def.name,
      showDimensions,
      unitGrid: unitGridCount,
      allowExplorerLink: false,
    };
  }, [solid, dims, def.name, showDimensions, showUnitGrid]);

  const handleSelectSolid = (next: SolidKind) => {
    setSolid(next);
    setDims(clampSolidDimensions(next, SOLID_DEFINITIONS[next].defaults));
    setUnfold(0);
    setIsPlayingNet(false);
    setMarkedFaces([]);
    if (next !== 'cube') setShowUnitGrid(false);
    setCameraCommand((prev) => ({preset: 'iso', seq: (prev?.seq ?? 0) + 1}));
  };

  const handleSliderChange = (key: 'a' | 'b' | 'h' | 'r' | 'R', rawVal: number) => {
    setDims((prev) => {
      const next: SolidDimensions = {...prev, [key]: rawVal};
      // Keep frustum inner radius/edge strictly smaller than base
      if (solid === 'coneFrustum') {
        if (key === 'R' && (next.r ?? 2) >= rawVal) {
          next.r = Math.max(0.5, Number((rawVal - 0.5).toFixed(1)));
        } else if (key === 'r' && rawVal >= (next.R ?? 4)) {
          next.R = Math.min(9, Number((rawVal + 0.5).toFixed(1)));
        }
      } else if (solid === 'pyramidFrustum') {
        if (key === 'a' && (next.b ?? 2.5) >= rawVal) {
          next.b = Math.max(0.5, Number((rawVal - 0.5).toFixed(1)));
        } else if (key === 'b' && rawVal >= (next.a ?? 5)) {
          next.a = Math.min(10, Number((rawVal + 0.5).toFixed(1)));
        }
      } else if (solid === 'squarePyramid' && key === 'a') {
        next.b = rawVal;
      }
      return clampSolidDimensions(solid, next);
    });
  };

  const triggerPreset = (preset: CameraPreset) => {
    setCameraCommand((prev) => ({preset, seq: (prev?.seq ?? 0) + 1}));
  };

  const relatedTopic = SOLID_TO_TOPIC[solid];
  const eulerValue = def.vertices - def.edges + def.faces;

  return (
    <section aria-label="3D-Entdecker für Geometrie-Körper" className="space-y-5">
      {/* Top editorial header */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-muted hover:text-accent transition-colors mb-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Zurück zu {backLabel}</span>
          </button>
          <h1 className="font-display text-2xl sm:text-[28px] font-extrabold text-ink tracking-tight leading-tight">
            3D-Entdecker · <span className="text-indigo-math">{def.name}</span>
          </h1>
          <p className="text-sm text-ink-muted mt-0.5">{def.summary}</p>
        </div>

        {onPracticeTopic && relatedTopic && (
          <button
            type="button"
            onClick={() => onPracticeTopic(relatedTopic)}
            className="w-full sm:w-auto text-center rounded-xl glass-control hover:border-accent/45 px-3.5 py-2.5 sm:py-2 text-xs font-semibold text-ink hover:text-accent transition-colors whitespace-nowrap shrink-0"
          >
            Aufgaben zu „{relatedTopic}“ üben →
          </button>
        )}
      </header>

      {/* Two-zone sandbox: spacious 3D stage (left) + control & formula deck (right) */}
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_356px] gap-5 items-start">
        {/* LEFT ZONE: Unobstructed 3D Studio Stage + Collapsible Bottom Dock */}
        <div className="space-y-3 min-w-0">
          <div className="relative">
            <Solid3DViewport
              spec={activeSpec}
              mode="explorer"
              size="hero"
              autoActivate
              hideInlineToolbar
              xray={xray}
              onXrayChange={setXray}
              showDimensions={showDimensions}
              onShowDimensionsChange={setShowDimensions}
              unfold={unfold}
              onUnfoldChange={setUnfold}
              isPlayingNet={isPlayingNet}
              onPlayingNetChange={setIsPlayingNet}
              markedFaces={markedFaces}
              onMarkedFacesChange={setMarkedFaces}
              cameraCommand={cameraCommand}
            />

            {/* Collapsible bottom dock (solid atelier porcelain, zero backdrop-blur near WebGL!) */}
            <div className="mt-2.5 rounded-2xl atelier-card overflow-hidden">
              <div className="px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                {/* Camera presets */}
                <div className="flex items-center gap-1" role="group" aria-label="Kamera-Ansichten">
                  {(
                    [
                      ['iso', 'Iso'],
                      ['front', 'Vorne'],
                      ['top', 'Oben'],
                      ['side', 'Seite'],
                    ] as [CameraPreset, string][]
                  ).map(([preset, label]) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => triggerPreset(preset)}
                      className="rounded-lg border border-border bg-canvas hover:bg-surface-muted hover:text-ink px-2.5 py-1 text-xs font-medium text-ink-muted transition-colors"
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {/* Mode toggles */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setXray((v) => !v)}
                    aria-pressed={xray}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                      xray
                        ? 'bg-accent-soft border-accent/40 text-accent'
                        : 'bg-canvas border-border text-ink-muted hover:text-ink hover:bg-surface-muted'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Röntgen</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowDimensions((v) => !v)}
                    aria-pressed={showDimensions}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                      showDimensions
                        ? 'bg-indigo-soft border-indigo-math/35 text-indigo-math'
                        : 'bg-canvas border-border text-ink-muted hover:text-ink hover:bg-surface-muted'
                    }`}
                  >
                    <Ruler className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Maße</span>
                  </button>

                  {solid === 'cube' && (
                    <button
                      type="button"
                      onClick={() => setShowUnitGrid((v) => !v)}
                      aria-pressed={showUnitGrid}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                        showUnitGrid
                          ? 'bg-indigo-soft border-indigo-math/35 text-indigo-math'
                          : 'bg-canvas border-border text-ink-muted hover:text-ink hover:bg-surface-muted'
                      }`}
                      title="Einheitswürfel-Gitter (a³) anzeigen"
                    >
                      <Grid3x3 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span className="hidden sm:inline">Gitter</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => triggerPreset('iso')}
                    aria-label="Kamera zurücksetzen"
                    title="Ansicht zurücksetzen"
                    className="w-7 h-7 rounded-lg border border-border bg-canvas hover:bg-surface-muted grid place-items-center text-ink-muted hover:text-ink"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setDockExpanded((v) => !v)}
                    aria-expanded={dockExpanded}
                    aria-label={dockExpanded ? 'Netz-Leiste einklappen' : 'Netz-Leiste ausklappen'}
                    className="w-7 h-7 rounded-lg border border-border bg-canvas hover:bg-surface-muted grid place-items-center text-ink-muted hover:text-ink"
                  >
                    {dockExpanded ? (
                      <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {dockExpanded && (
                <div className="border-t border-border bg-canvas/60 px-3 py-2.5">
                  {def.foldable ? (
                    <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => setIsPlayingNet((v) => !v)}
                        aria-label={
                          isPlayingNet ? 'Netz-Animation pausieren' : 'Körpernetz animieren'
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-ok hover:bg-emerald-700 text-white px-2.5 py-1.5 text-xs font-semibold transition-colors shrink-0"
                      >
                        {isPlayingNet ? (
                          <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <Play className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        <span>{isPlayingNet ? 'Pause' : unfold > 0.5 ? 'Zuklappen' : 'Aufklappen'}</span>
                      </button>

                      <div className="flex items-center gap-2 flex-1 min-w-[160px]">
                        <Layers className="w-3.5 h-3.5 text-emerald-ok shrink-0" aria-hidden="true" />
                        <label
                          htmlFor="explorer-net-slider"
                          className="text-xs font-medium text-ink-muted shrink-0"
                        >
                          Körpernetz
                        </label>
                        <input
                          id="explorer-net-slider"
                          type="range"
                          min={0}
                          max={100}
                          step={1}
                          value={Math.round(unfold * 100)}
                          onChange={(e) => {
                            setIsPlayingNet(false);
                            setUnfold(Number(e.target.value) / 100);
                          }}
                          className="flex-1 h-1.5 accent-emerald-ok cursor-pointer"
                        />
                        <span className="font-mono text-xs font-semibold tabular-nums text-ink w-10 text-right">
                          {Math.round(unfold * 100)} %
                        </span>
                      </div>

                      <div className="hidden md:flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setIsPlayingNet(false);
                            setUnfold(0);
                            triggerPreset('iso');
                          }}
                          className="px-2 py-1 rounded-md border border-border bg-white text-[11px] font-mono text-ink-muted hover:text-ink"
                        >
                          0 %
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setIsPlayingNet(false);
                            setUnfold(1);
                            triggerPreset('iso');
                          }}
                          className="px-2 py-1 rounded-md border border-border bg-white text-[11px] font-mono text-ink-muted hover:text-ink"
                        >
                          100 %
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-ink-muted leading-relaxed flex items-start gap-2">
                      <Layers className="w-3.5 h-3.5 text-ink-subtle mt-0.5 shrink-0" aria-hidden="true" />
                      <span>{def.unfoldNote}</span>
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Crisp semantic color legend + interaction guide */}
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 px-1 text-[11px] text-ink-muted">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-0.5 bg-indigo-math rounded-full" aria-hidden="true" />
                Kanten / a
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-0.5 bg-emerald-ok rounded-full" aria-hidden="true" />
                Grundfläche G / r
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-0.5 bg-accent rounded-full" aria-hidden="true" />
                Höhe h
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-0.5 bg-amber-hint rounded-full" aria-hidden="true" />
                Mantellinie s / hₛ
              </span>
            </div>
            <span className="text-ink-subtle">
              Klicke eine Fläche an, um sie beim Zählen zu markieren.
            </span>
          </div>

          {/* Solid picker grid underneath stage on desktop for roomy visual selection */}
          <div className="atelier-card rounded-[22px] p-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xs font-semibold tracking-wider text-ink-subtle uppercase">
                Körper auswählen
              </h2>
              <span className="font-mono text-[11px] tabular-nums text-ink-subtle">
                {SOLID_ORDER.length} Modelle
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-7 gap-2">
              {SOLID_ORDER.map((kind) => {
                const itemDef = SOLID_DEFINITIONS[kind];
                const isActive = kind === solid;
                return (
                  <button
                    key={kind}
                    type="button"
                    onClick={() => handleSelectSolid(kind)}
                    aria-pressed={isActive}
                    className={`rounded-xl border p-2 flex flex-col items-center gap-1 text-center transition-colors ${
                      isActive
                        ? 'border-indigo-math bg-indigo-soft/60 text-indigo-math'
                        : 'border-border bg-canvas/60 hover:bg-white hover:border-border-strong text-ink-muted hover:text-ink'
                    }`}
                  >
                    <SolidSvgPreview solid={kind} className="w-12 h-8" />
                    <span className="text-[11px] font-semibold leading-tight truncate w-full">
                      {itemDef.shortName}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* RIGHT ZONE: Live Dimension Sliders, Topology & Formula Breakdown */}
        <div className="space-y-4 min-w-0">
          {/* Sliders card */}
          <article className="atelier-card rounded-[22px] p-4 space-y-3.5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-bold text-ink">
                Maße live ändern
              </h2>
              <button
                type="button"
                onClick={() =>
                  setDims(clampSolidDimensions(solid, SOLID_DEFINITIONS[solid].defaults))
                }
                className="text-[11px] font-semibold text-ink-muted hover:text-accent transition-colors"
              >
                Standardmaße
              </button>
            </div>

            <div className="space-y-3">
              {def.sliders.map((slider) => {
                const val = Number(dims[slider.key] ?? def.defaults[slider.key] ?? slider.min);
                const inputId = `slider-${solid}-${slider.key}`;
                return (
                  <div key={slider.key} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <label htmlFor={inputId} className="font-medium text-ink flex items-center gap-1.5">
                        <span className={`font-mono font-bold ${TEXT_ACCENT[slider.color]}`}>
                          {slider.symbol}
                        </span>
                        <span className="text-ink-muted">{slider.label}</span>
                      </label>
                      <span className="font-mono font-semibold tabular-nums text-ink">
                        {formatNum(val)} {dims.unit ?? 'cm'}
                      </span>
                    </div>
                    <input
                      id={inputId}
                      type="range"
                      min={slider.min}
                      max={slider.max}
                      step={slider.step}
                      value={val}
                      onChange={(e) => handleSliderChange(slider.key, Number(e.target.value))}
                      className={`w-full h-1.5 cursor-pointer ${SLIDER_ACCENT[slider.color]}`}
                    />
                    <div className="flex justify-between font-mono text-[10px] tabular-nums text-ink-subtle">
                      <span>{formatNum(slider.min)}</span>
                      <span>{formatNum(slider.max)} {dims.unit ?? 'cm'}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </article>

          {/* Topology & Interactive Face Counter */}
          <article className="atelier-card rounded-[22px] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-bold text-ink">
                Ecken, Kanten & Flächen
              </h2>
              {def.isPolyhedron && (
                <span className="font-mono text-[11px] tabular-nums text-ink-subtle">
                  E−K+F = {eulerValue}
                </span>
              )}
            </div>

            <div className="grid grid-cols-3 divide-x divide-border border border-border rounded-xl bg-canvas/60 text-center py-2.5">
              <div>
                <strong className="block font-mono text-lg font-bold tabular-nums text-ink leading-none">
                  {def.vertices}
                </strong>
                <span className="text-[11px] text-ink-muted mt-1 block">Ecken (E)</span>
              </div>
              <div>
                <strong className="block font-mono text-lg font-bold tabular-nums text-ink leading-none">
                  {def.edges}
                </strong>
                <span className="text-[11px] text-ink-muted mt-1 block">Kanten (K)</span>
              </div>
              <div>
                <strong className="block font-mono text-lg font-bold tabular-nums text-indigo-math leading-none">
                  {def.faces}
                </strong>
                <span className="text-[11px] text-ink-muted mt-1 block">Flächen (F)</span>
              </div>
            </div>

            <div className="flex items-center justify-between pt-0.5 text-xs">
              <span className="text-ink-muted">
                Markiert:{' '}
                <strong className="font-mono tabular-nums text-accent">
                  {markedFaces.length} / {def.selectableFaces}
                </strong>
              </span>
              {markedFaces.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setMarkedFaces([])}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-ink-muted hover:text-coral-err transition-colors"
                >
                  <Trash2 className="w-3 h-3" aria-hidden="true" />
                  <span>Löschen</span>
                </button>
              ) : (
                <span className="text-[11px] text-ink-subtle">Fläche im 3D klicken</span>
              )}
            </div>
          </article>

          {/* Step-by-step live formulas */}
          <article className="atelier-card rounded-[22px] p-4 space-y-2.5">
            <h2 className="font-display text-sm font-bold text-ink">
              Formeln & Live-Rechnung
            </h2>

            <div className="space-y-2">
              {metrics.formulas.map((row) => (
                <div
                  key={row.symbol}
                  className="rounded-xl border border-border bg-canvas/60 px-3 py-2.5"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${DOT_ACCENT[row.accent]}`}
                        aria-hidden="true"
                      />
                      <span>{row.title}</span>
                    </span>
                    <span className="font-mono text-[11px] text-ink-muted">
                      {row.formula}
                    </span>
                  </div>
                  <div className="mt-1 flex items-baseline justify-between gap-2 flex-wrap">
                    <span className="font-mono text-[11px] tabular-nums text-ink-subtle">
                      = {row.substituted}
                    </span>
                    <div className="text-right">
                      {row.exactPi && (
                        <span className="font-mono text-[11px] font-semibold tabular-nums text-ink-muted mr-1.5">
                          {row.exactPi}
                        </span>
                      )}
                      <strong
                        className={`font-mono text-sm font-bold tabular-nums ${TEXT_ACCENT[row.accent]}`}
                      >
                        {row.result}
                      </strong>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
