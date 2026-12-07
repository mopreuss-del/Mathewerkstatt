import {useCallback, useEffect, useRef, useState} from 'react';
import {Eraser, FileText, Pencil, Trash2, Undo2} from 'lucide-react';

export interface ScratchStroke {
  color: string;
  size: number;
  points: Array<{x: number; y: number}>;
}

export interface ScratchpadData {
  strokes: ScratchStroke[];
  text: string;
}

interface ScratchpadPanelProps {
  strokes: ScratchStroke[];
  text: string;
  onChangeStrokes: (next: ScratchStroke[]) => void;
  onChangeText: (next: string) => void;
}

const INK_COLORS = [
  {id: 'ink', label: 'Tinte', hex: '#1E293B', dotClass: 'bg-[#1E293B]'},
  {id: 'indigo', label: 'Indigo', hex: '#4338CA', dotClass: 'bg-[#4338CA]'},
  {id: 'accent', label: 'Orange', hex: '#D96B38', dotClass: 'bg-[#D96B38]'},
] as const;

export function ScratchpadPanel({
  strokes,
  text,
  onChangeStrokes,
  onChangeText,
}: ScratchpadPanelProps) {
  const [tab, setTab] = useState<'draw' | 'text'>('draw');
  const [color, setColor] = useState<string>(INK_COLORS[0].hex);
  const [eraser, setEraser] = useState<boolean>(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const drawingRef = useRef<boolean>(false);
  const activeStrokeRef = useRef<ScratchStroke | null>(null);
  const strokesRef = useRef<ScratchStroke[]>(strokes);
  strokesRef.current = strokes;

  const redraw = useCallback((list: ScratchStroke[], live?: ScratchStroke | null) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const width = canvas.width / dpr;
    const height = canvas.height / dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    // Subtle 20px Karo grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.24)';
    ctx.lineWidth = 1;
    const step = 20;
    ctx.beginPath();
    for (let x = step; x < width; x += step) {
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, height);
    }
    for (let y = step; y < height; y += step) {
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(width, y + 0.5);
    }
    ctx.stroke();

    const drawOne = (stroke: ScratchStroke) => {
      if (stroke.points.length === 0) return;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = stroke.color === 'erase' ? '#FDFCFA' : stroke.color;
      ctx.lineWidth = stroke.size;
      ctx.beginPath();
      const first = stroke.points[0];
      ctx.moveTo(first.x * width, first.y * height);
      if (stroke.points.length === 1) {
        ctx.lineTo(first.x * width + 0.1, first.y * height + 0.1);
      } else {
        for (let i = 1; i < stroke.points.length; i++) {
          ctx.lineTo(stroke.points[i].x * width, stroke.points[i].y * height);
        }
      }
      ctx.stroke();
      ctx.restore();
    };

    for (const s of list) drawOne(s);
    if (live) drawOne(live);
  }, []);

  useEffect(() => {
    if (tab !== 'draw') return;
    const syncSize = () => {
      const canvas = canvasRef.current;
      const box = containerRef.current;
      if (!canvas || !box) return;
      const rect = box.getBoundingClientRect();
      if (rect.width <= 0) return;
      const dpr = window.devicePixelRatio || 1;
      const height = 210;
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(height * dpr);
      redraw(strokesRef.current, activeStrokeRef.current);
    };

    syncSize();
    const ro = new ResizeObserver(syncSize);
    if (containerRef.current) ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, [tab, redraw]);

  useEffect(() => {
    if (tab === 'draw') redraw(strokes, activeStrokeRef.current);
  }, [strokes, tab, redraw]);

  const toNormPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.min(1, Math.max(0, (e.clientX - rect.left) / Math.max(1, rect.width))),
      y: Math.min(1, Math.max(0, (e.clientY - rect.top) / Math.max(1, rect.height))),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const stroke: ScratchStroke = {
      color: eraser ? 'erase' : color,
      size: eraser ? 18 : 2.3,
      points: [toNormPoint(e)],
    };
    activeStrokeRef.current = stroke;
    redraw(strokesRef.current, stroke);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !activeStrokeRef.current) return;
    activeStrokeRef.current.points.push(toNormPoint(e));
    redraw(strokesRef.current, activeStrokeRef.current);
  };

  const finishStroke = () => {
    if (!drawingRef.current || !activeStrokeRef.current) return;
    const finished = activeStrokeRef.current;
    drawingRef.current = false;
    activeStrokeRef.current = null;
    onChangeStrokes([...strokesRef.current, finished]);
  };

  return (
    <div className="mt-3 rounded-xl border border-border bg-[#FDFCFA] overflow-hidden">
      <div className="px-3 py-2 border-b border-border/80 bg-surface-muted/50 flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1 p-0.5 bg-white border border-border rounded-lg">
          <button
            type="button"
            onClick={() => setTab('draw')}
            className={`px-2.5 py-1 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
              tab === 'draw' ? 'bg-ink text-white' : 'text-ink-muted hover:text-ink'
            }`}
          >
            <Pencil className="w-3 h-3" aria-hidden="true" />
            <span>Karo-Skizze</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('text')}
            className={`px-2.5 py-1 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
              tab === 'text' ? 'bg-ink text-white' : 'text-ink-muted hover:text-ink'
            }`}
          >
            <FileText className="w-3 h-3" aria-hidden="true" />
            <span>Notiz</span>
          </button>
        </div>

        {tab === 'draw' ? (
          <div className="flex items-center gap-1.5">
            {INK_COLORS.map((c) => {
              const active = !eraser && color === c.hex;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setEraser(false);
                    setColor(c.hex);
                  }}
                  aria-label={`Stiftfarbe ${c.label}`}
                  aria-pressed={active}
                  className={`w-6 h-6 rounded-md border grid place-items-center transition-colors shrink-0 ${
                    active ? 'border-ink bg-white ring-2 ring-ink/15' : 'border-border bg-white/70 hover:border-border-strong'
                  }`}
                >
                  <span className={`w-3 h-3 rounded-full ${c.dotClass}`} />
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setEraser((prev) => !prev)}
              aria-label="Radierer"
              aria-pressed={eraser}
              className={`h-6 px-2 rounded-md border text-[11px] font-medium inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
                eraser
                  ? 'border-ink bg-ink text-white'
                  : 'border-border bg-white text-ink-muted hover:text-ink'
              }`}
            >
              <Eraser className="w-3 h-3" aria-hidden="true" />
              <span className="hidden sm:inline">Radierer</span>
            </button>

            <button
              type="button"
              onClick={() => strokes.length > 0 && onChangeStrokes(strokes.slice(0, -1))}
              disabled={strokes.length === 0}
              aria-label="Letzten Strich rückgängig machen"
              className="h-6 w-6 rounded-md border border-border bg-white text-ink-muted hover:text-ink disabled:opacity-40 grid place-items-center transition-colors shrink-0"
            >
              <Undo2 className="w-3 h-3" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => onChangeStrokes([])}
              disabled={strokes.length === 0}
              aria-label="Zeichnung löschen"
              className="h-6 w-6 rounded-md border border-border bg-white text-ink-muted hover:text-coral-err disabled:opacity-40 grid place-items-center transition-colors shrink-0"
            >
              <Trash2 className="w-3 h-3" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => onChangeText('')}
            disabled={!text}
            className="h-6 px-2 rounded-md border border-border bg-white text-[11px] font-medium text-ink-muted hover:text-coral-err disabled:opacity-40 inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
          >
            <Trash2 className="w-3 h-3" aria-hidden="true" />
            <span>Leeren</span>
          </button>
        )}
      </div>

      {tab === 'draw' ? (
        <div ref={containerRef} className="w-full h-[210px] relative select-none">
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={finishStroke}
            onPointerCancel={finishStroke}
            className="w-full h-full block touch-none cursor-crosshair"
            aria-label="Digitaler Karo-Schmierzettel zum Zeichnen"
          />
          {strokes.length === 0 && (
            <span className="pointer-events-none absolute bottom-2 right-3 text-[11px] text-ink-subtle/80">
              Mit Maus, Stift oder Finger rechnen & skizzieren
            </span>
          )}
        </div>
      ) : (
        <textarea
          value={text}
          onChange={(e) => onChangeText(e.target.value)}
          rows={6}
          placeholder="Nebenrechnungen, Zwischenschritte, Formel notieren …"
          aria-label="Text-Schmierzettel für Nebenrechnungen"
          className="w-full p-3 bg-[#FDFCFA] font-mono text-xs leading-relaxed text-ink placeholder:text-ink-subtle/75 focus:outline-none resize-y"
        />
      )}
    </div>
  );
}
