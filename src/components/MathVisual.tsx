import type {MathVisualSpec} from '../types/math';

interface MathVisualProps {
  spec: MathVisualSpec;
  large?: boolean;
}

function FractionBar({
  numerator,
  denominator,
  color = '#4338CA',
  fillSoft = '#EEF2FF',
}: {
  numerator: number;
  denominator: number;
  color?: string;
  fillSoft?: string;
}) {
  const safeDen = Math.max(1, Math.min(16, denominator));
  const safeNum = Math.max(0, Math.min(safeDen, numerator));
  const width = 200;
  const height = 28;
  const cellW = width / safeDen;

  return (
    <div className="flex items-center gap-3">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-44 sm:w-52 h-7 shrink-0"
        role="img"
        aria-label={`Bruchstreifen ${safeNum} von ${safeDen}`}
      >
        {Array.from({length: safeDen}, (_, idx) => {
          const filled = idx < safeNum;
          return (
            <rect
              key={idx}
              x={idx * cellW + 0.5}
              y={0.5}
              width={Math.max(1, cellW - 1)}
              height={height - 1}
              rx={idx === 0 || idx === safeDen - 1 ? 3 : 1}
              fill={filled ? color : fillSoft}
              stroke="#CBD5E1"
              strokeWidth={1}
            />
          );
        })}
      </svg>
      <span className="font-mono text-xs font-semibold text-ink tabular-nums">
        {numerator}/{denominator}
      </span>
    </div>
  );
}

export function MathVisual({spec, large = false}: MathVisualProps) {
  const boxClass = large
    ? 'bg-canvas border border-border rounded-2xl p-4 inline-flex flex-col items-center justify-center'
    : 'bg-canvas border border-border rounded-xl p-3 inline-flex flex-col items-center justify-center';

  if (spec.kind === 'fraction') {
    return (
      <div className={`${boxClass} gap-2`}>
        <FractionBar numerator={spec.numerator} denominator={spec.denominator} />
        {spec.secondNumerator !== undefined && spec.secondDenominator !== undefined && (
          <FractionBar
            numerator={spec.secondNumerator}
            denominator={spec.secondDenominator}
            color="#D96B38"
            fillSoft="#FDF1EB"
          />
        )}
        {spec.label && (
          <span className="text-[11px] font-mono text-ink-muted">{spec.label}</span>
        )}
      </div>
    );
  }

  if (spec.kind === 'rectangle') {
    return (
      <div className={boxClass}>
        <svg viewBox="0 0 220 120" className={large ? 'w-64 h-36' : 'w-48 h-28'} role="img" aria-label="Rechteck Skizze">
          <rect x="34" y="22" width="136" height="68" fill="#EEF2FF" stroke="#4338CA" strokeWidth="2" rx="3" />
          <path d="M 34 78 L 46 78 L 46 90" fill="none" stroke="#4338CA" strokeWidth="1.5" />
          <text x="102" y="108" textAnchor="middle" fill="#1E293B" fontSize="12" fontFamily="IBM Plex Mono, monospace" fontWeight="600">
            {spec.widthLabel}
          </text>
          <text x="180" y="60" textAnchor="start" fill="#D96B38" fontSize="12" fontFamily="IBM Plex Mono, monospace" fontWeight="600">
            {spec.heightLabel}
          </text>
        </svg>
      </div>
    );
  }

  if (spec.kind === 'triangle') {
    return (
      <div className={boxClass}>
        <svg viewBox="0 0 220 128" className={large ? 'w-64 h-36' : 'w-48 h-28'} role="img" aria-label="Dreieck Skizze">
          <polygon points="28,96 192,96 122,22" fill="#ECFDF3" stroke="#15803D" strokeWidth="2" strokeLinejoin="round" />
          <line x1="122" y1="22" x2="122" y2="96" stroke="#D96B38" strokeWidth="1.75" strokeDasharray="4 3" />
          <path d="M 122 86 L 132 86 L 132 96" fill="none" stroke="#D96B38" strokeWidth="1.5" />
          <text x="110" y="114" textAnchor="middle" fill="#1E293B" fontSize="12" fontFamily="IBM Plex Mono, monospace" fontWeight="600">
            {spec.baseLabel}
          </text>
          <text x="129" y="64" textAnchor="start" fill="#D96B38" fontSize="12" fontFamily="IBM Plex Mono, monospace" fontWeight="600">
            {spec.heightLabel}
          </text>
        </svg>
      </div>
    );
  }

  if (spec.kind === 'rightTriangle') {
    return (
      <div className={boxClass}>
        <svg viewBox="0 0 220 128" className={large ? 'w-64 h-36' : 'w-48 h-28'} role="img" aria-label="Rechtwinkliges Dreieck">
          <polygon points="44,96 176,96 44,24" fill="#EEF2FF" stroke="#4338CA" strokeWidth="2" strokeLinejoin="round" />
          <path d="M 44 82 L 58 82 L 58 96" fill="none" stroke="#4338CA" strokeWidth="1.5" />
          <circle cx="51" cy="89" r="1.8" fill="#4338CA" />
          <text x="36" y="62" textAnchor="end" fill="#1E293B" fontSize="11.5" fontFamily="IBM Plex Mono, monospace" fontWeight="600">
            {spec.aLabel}
          </text>
          <text x="110" y="114" textAnchor="middle" fill="#1E293B" fontSize="11.5" fontFamily="IBM Plex Mono, monospace" fontWeight="600">
            {spec.bLabel}
          </text>
          <text x="122" y="54" textAnchor="start" fill="#D96B38" fontSize="11.5" fontFamily="IBM Plex Mono, monospace" fontWeight="600">
            {spec.cLabel}
          </text>
        </svg>
      </div>
    );
  }

  if (spec.kind === 'parallelogram') {
    return (
      <div className={boxClass}>
        <svg viewBox="0 0 220 124" className={large ? 'w-64 h-36' : 'w-48 h-28'} role="img" aria-label="Parallelogramm Skizze">
          <polygon points="32,94 162,94 188,26 58,26" fill="#ECFDF3" stroke="#15803D" strokeWidth="2" strokeLinejoin="round" />
          <line x1="68" y1="26" x2="68" y2="94" stroke="#D96B38" strokeWidth="1.75" strokeDasharray="4 3" />
          <text x="97" y="112" textAnchor="middle" fill="#1E293B" fontSize="12" fontFamily="IBM Plex Mono, monospace" fontWeight="600">
            {spec.baseLabel}
          </text>
          <text x="76" y="64" textAnchor="start" fill="#D96B38" fontSize="12" fontFamily="IBM Plex Mono, monospace" fontWeight="600">
            {spec.heightLabel}
          </text>
        </svg>
      </div>
    );
  }

  if (spec.kind === 'trapezoid') {
    return (
      <div className={boxClass}>
        <svg viewBox="0 0 220 128" className={large ? 'w-64 h-36' : 'w-48 h-28'} role="img" aria-label="Trapez Skizze">
          <polygon points="28,96 192,96 154,28 66,28" fill="#ECFDF3" stroke="#15803D" strokeWidth="2" strokeLinejoin="round" />
          <line x1="88" y1="28" x2="88" y2="96" stroke="#D96B38" strokeWidth="1.75" strokeDasharray="4 3" />
          <text x="110" y="19" textAnchor="middle" fill="#1E293B" fontSize="12" fontFamily="IBM Plex Mono, monospace" fontWeight="600">
            c = {spec.cLabel}
          </text>
          <text x="110" y="114" textAnchor="middle" fill="#1E293B" fontSize="12" fontFamily="IBM Plex Mono, monospace" fontWeight="600">
            a = {spec.aLabel}
          </text>
          <text x="95" y="66" textAnchor="start" fill="#D96B38" fontSize="12" fontFamily="IBM Plex Mono, monospace" fontWeight="600">
            h = {spec.heightLabel}
          </text>
        </svg>
      </div>
    );
  }

  if (spec.kind === 'rhombus') {
    return (
      <div className={boxClass}>
        <svg viewBox="0 0 220 128" className={large ? 'w-64 h-36' : 'w-48 h-28'} role="img" aria-label="Raute Skizze">
          <polygon points="110,16 184,64 110,112 36,64" fill="#EEF2FF" stroke="#4338CA" strokeWidth="2" strokeLinejoin="round" />
          <line x1="36" y1="64" x2="184" y2="64" stroke="#D96B38" strokeWidth="1.5" strokeDasharray="4 3" />
          <line x1="110" y1="16" x2="110" y2="112" stroke="#D96B38" strokeWidth="1.5" strokeDasharray="4 3" />
          <text x="148" y="58" textAnchor="middle" fill="#1E293B" fontSize="11" fontFamily="IBM Plex Mono, monospace" fontWeight="600">
            {spec.d1Label}
          </text>
          <text x="116" y="38" textAnchor="start" fill="#D96B38" fontSize="11" fontFamily="IBM Plex Mono, monospace" fontWeight="600">
            {spec.d2Label}
          </text>
        </svg>
      </div>
    );
  }

  if (spec.kind === 'circle') {
    return (
      <div className={boxClass}>
        <svg viewBox="0 0 200 120" className={large ? 'w-56 h-34' : 'w-44 h-28'} role="img" aria-label="Kreis Skizze">
          {spec.mode === 'full' ? (
            <>
              <circle cx="100" cy="60" r="44" fill="#EEF2FF" stroke="#4338CA" strokeWidth="2" />
              <line x1="100" y1="60" x2="144" y2="60" stroke="#D96B38" strokeWidth="2" />
              <circle cx="100" cy="60" r="3" fill="#1E293B" />
              <text x="122" y="53" textAnchor="middle" fill="#D96B38" fontSize="11.5" fontFamily="IBM Plex Mono, monospace" fontWeight="600">
                r = {spec.radiusLabel}
              </text>
            </>
          ) : (
            <>
              <path d="M 52 84 A 48 48 0 0 1 148 84 Z" fill="#EEF2FF" stroke="#4338CA" strokeWidth="2" />
              <line x1="100" y1="84" x2="148" y2="84" stroke="#D96B38" strokeWidth="2" />
              <circle cx="100" cy="84" r="3" fill="#1E293B" />
              <text x="124" y="102" textAnchor="middle" fill="#D96B38" fontSize="11.5" fontFamily="IBM Plex Mono, monospace" fontWeight="600">
                r = {spec.radiusLabel}
              </text>
            </>
          )}
        </svg>
      </div>
    );
  }

  // Coordinate grid
  const clampedX = Math.max(-4, Math.min(4, spec.x));
  const clampedY = Math.max(-4, Math.min(4, spec.y));
  const px = 100 + clampedX * 16;
  const py = 64 - clampedY * 11;

  return (
    <div className={boxClass}>
      <svg viewBox="0 0 200 128" className={large ? 'w-56 h-36' : 'w-44 h-28'} role="img" aria-label={`Koordinatensystem mit ${spec.label}`}>
        <line x1="20" y1="64" x2="182" y2="64" stroke="#94A3B8" strokeWidth="1.5" />
        <line x1="100" y1="12" x2="100" y2="116" stroke="#94A3B8" strokeWidth="1.5" />
        <text x="148" y="28" fill="#94A3B8" fontSize="10" fontFamily="IBM Plex Mono, monospace">I</text>
        <text x="48" y="28" fill="#94A3B8" fontSize="10" fontFamily="IBM Plex Mono, monospace">II</text>
        <text x="46" y="106" fill="#94A3B8" fontSize="10" fontFamily="IBM Plex Mono, monospace">III</text>
        <text x="146" y="106" fill="#94A3B8" fontSize="10" fontFamily="IBM Plex Mono, monospace">IV</text>
        <circle cx={px} cy={py} r="4.5" fill="#D96B38" />
        <text x={Math.min(165, px + 7)} y={Math.min(114, py - 4)} fill="#1E293B" fontSize="10.5" fontFamily="IBM Plex Mono, monospace" fontWeight="600">
          {spec.label}
        </text>
      </svg>
    </div>
  );
}
