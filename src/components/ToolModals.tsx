import {useEffect, useRef, useState} from 'react';
import {ArrowRight, Calculator, Sigma, X} from 'lucide-react';
import {evaluateMathExpression} from '../utils/mathParser';
import type {ActiveToolModal} from '../types/math';

interface ToolModalsProps {
  activeModal: ActiveToolModal;
  onClose: () => void;
}

const FORMULAS = [
  {label: 'Bruch addieren (gleichnamig)', formula: 'a/b + c/b = (a + c)/b'},
  {label: 'Bruch multiplizieren', formula: 'a/b · c/d = (a · c)/(b · d)'},
  {label: 'Rechteckfläche', formula: 'A = a · b'},
  {label: 'Dreieckfläche', formula: 'A = g · h / 2'},
  {label: 'Trapezfläche', formula: 'A = (a + c) · h / 2'},
  {label: 'Kreisumfang & -fläche', formula: 'U = 2πr  ·  A = πr²'},
  {label: 'Würfel – Oberfläche', formula: 'O = 6 · a²'},
  {label: 'Quader – Oberfläche', formula: 'O = 2 · (ab + ah + bh)'},
  {label: 'Prozentwert', formula: 'W = G · p / 100'},
  {label: 'Satz des Pythagoras', formula: 'a² + b² = c²'},
];

export function ToolModals({activeModal, onClose}: ToolModalsProps) {
  const [calcInput, setCalcInput] = useState('');
  const [calcOutput, setCalcOutput] = useState<{ok: boolean; text: string}>({
    ok: true,
    text: 'Dein Ergebnis erscheint hier.',
  });
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!activeModal) return;
    closeButtonRef.current?.focus();
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [activeModal, onClose]);

  if (!activeModal) return null;

  const handleCalculate = (e: React.FormEvent) => {
    e.preventDefault();
    const res = evaluateMathExpression(calcInput);
    if (res.ok) {
      setCalcOutput({ok: true, text: `Ergebnis: ${res.formatted}`});
    } else {
      setCalcOutput({ok: false, text: res.error});
    }
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 glass-backdrop flex items-center justify-center overflow-y-auto p-3 sm:p-4"
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="toolModalTitle"
        className="w-full max-w-lg max-h-[90dvh] my-auto overflow-y-auto editorial-scroll glass-modal rounded-[22px] sm:rounded-[24px] p-4 sm:p-6"
      >
        <div className="flex items-start justify-between gap-4 mb-5">
          <div className="flex items-center gap-3">
            <span
              className={`w-10 h-10 rounded-xl grid place-items-center shrink-0 ${
                activeModal === 'formulas'
                  ? 'bg-indigo-soft text-indigo-math'
                  : 'bg-emerald-soft text-emerald-ok'
              }`}
            >
              {activeModal === 'formulas' ? (
                <Sigma className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Calculator className="w-5 h-5" aria-hidden="true" />
              )}
            </span>
            <div>
              <span className="text-[11px] font-semibold tracking-wider text-ink-subtle uppercase block">
                Schnelle Hilfe
              </span>
              <h2 id="toolModalTitle" className="font-display font-extrabold text-xl text-ink">
                {activeModal === 'formulas' ? 'Formelsammlung' : 'Rechenzeile'}
              </h2>
            </div>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Schließen"
            className="w-9 h-9 rounded-xl glass-control grid place-items-center text-ink-muted hover:text-ink transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {activeModal === 'formulas' ? (
          <div className="space-y-2 max-h-[60vh] overflow-y-auto editorial-scroll pr-1">
            {FORMULAS.map((row) => (
              <div
                key={row.label}
                className="atelier-card rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-2"
              >
                <span className="text-xs font-medium text-ink-muted">{row.label}</span>
                <strong className="font-mono text-sm font-semibold text-indigo-math tabular-nums">
                  {row.formula}
                </strong>
              </div>
            ))}
          </div>
        ) : (
          <form onSubmit={handleCalculate} className="space-y-3.5">
            <div>
              <label htmlFor="calcInput" className="block text-xs font-medium text-ink-muted mb-1.5">
                Gib eine Rechnung ein (z. B. <span className="font-mono">(24 + 18) / 6</span> oder{' '}
                <span className="font-mono">25% * 80</span>)
              </label>
              <input
                id="calcInput"
                type="text"
                inputMode="decimal"
                value={calcInput}
                onChange={(e) => setCalcInput(e.target.value)}
                placeholder="z. B. (24 + 18) / 6"
                className="w-full h-11 rounded-xl glass-well px-3.5 font-mono text-sm text-ink focus:outline-none focus:border-accent focus:bg-white transition-colors"
              />
            </div>

            <div
              role="status"
              aria-live="polite"
              className={`rounded-xl border px-4 py-3 font-mono text-sm font-semibold tabular-nums ${
                calcOutput.ok
                  ? 'bg-emerald-soft border-emerald-200 text-emerald-ok'
                  : 'bg-coral-soft border-red-200 text-coral-err'
              }`}
            >
              {calcOutput.text}
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setCalcInput('');
                  setCalcOutput({ok: true, text: 'Dein Ergebnis erscheint hier.'});
                }}
                className="h-10 px-3.5 rounded-xl glass-control text-xs font-medium text-ink-muted hover:text-ink transition-colors whitespace-nowrap shrink-0"
              >
                Leeren
              </button>
              <button
                type="submit"
                className="h-10 px-4 rounded-xl bg-ink text-white hover:bg-ink/90 text-xs font-semibold transition-colors inline-flex items-center gap-2"
              >
                <span>Ausrechnen</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
