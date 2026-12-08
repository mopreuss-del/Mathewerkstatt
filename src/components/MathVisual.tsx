import type {MathVisualSpec} from '../types/math';
import {useSolidExplorerNav} from '../context/SolidExplorerContext';
import {Solid3DViewport} from './Solid3DViewport';

interface MathVisualProps {
  spec: MathVisualSpec;
  large?: boolean;
  examMode?: boolean;
  autoActivate3D?: boolean;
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
    <div className="w-full max-w-[260px] flex items-center justify-center gap-2.5 sm:gap-3">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full max-w-[11rem] sm:max-w-[13rem] h-auto shrink"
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

export function MathVisual({
  spec,
  large = false,
  examMode = false,
  autoActivate3D = false,
}: MathVisualProps) {
  const explorerNav = useSolidExplorerNav();

  if (spec.kind === 'solid3d') {
    return (
      <Solid3DViewport
        spec={spec}
        mode={examMode ? 'exam' : 'exercise'}
        size={large ? 'large' : 'compact'}
        autoActivate={autoActivate3D}
        onOpenInExplorer={!examMode ? explorerNav?.openInExplorer : undefined}
      />
    );
  }

  const boxClass = large
    ? 'bg-canvas border border-border rounded-2xl p-3 sm:p-4 w-full sm:w-auto max-w-full flex sm:inline-flex flex-col items-center justify-center overflow-hidden'
    : 'bg-canvas border border-border rounded-xl p-2.5 sm:p-3 w-full sm:w-auto max-w-full flex sm:inline-flex flex-col items-center justify-center overflow-hidden';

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

  if (spec.kind === 'fractionPie') {
    const den = Math.max(2, Math.min(12, Math.round(spec.denominator)));
    const num = Math.max(0, Math.round(spec.numerator));
    const piesCount = Math.max(1, Math.min(4, Math.ceil(num / den) || 1));
    const r = 34;
    const gap = 82;
    const totalW = piesCount * gap + 12;

    const renderSlice = (cx: number, cy: number, idx: number, filled: boolean) => {
      const startAngle = -Math.PI / 2 + (idx * 2 * Math.PI) / den;
      const endAngle = -Math.PI / 2 + ((idx + 1) * 2 * Math.PI) / den;
      const x1 = cx + r * Math.cos(startAngle);
      const y1 = cy + r * Math.sin(startAngle);
      const x2 = cx + r * Math.cos(endAngle);
      const y2 = cy + r * Math.sin(endAngle);
      const largeArc = endAngle - startAngle > Math.PI ? 1 : 0;
      const d = `M ${cx} ${cy} L ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`;
      return (
        <path
          key={idx}
          d={d}
          fill={filled ? '#4338CA' : '#EEF2FF'}
          fillOpacity={filled ? 0.78 : 1}
          stroke="#FFFFFF"
          strokeWidth="1.5"
        />
      );
    };

    return (
      <div className={`${boxClass} gap-2`}>
        <svg
          viewBox={`0 0 ${totalW} 88`}
          className={large ? 'h-28 max-w-full' : 'h-24 max-w-full'}
          role="img"
          aria-label={spec.label ?? 'Bruchtorte'}
        >
          {Array.from({length: piesCount}, (_, pIdx) => {
            const cx = 46 + pIdx * gap;
            const cy = 44;
            const filledInPie = Math.max(0, Math.min(den, num - pIdx * den));
            return (
              <g key={pIdx}>
                {Array.from({length: den}, (_, sIdx) =>
                  renderSlice(cx, cy, sIdx, sIdx < filledInPie),
                )}
                <circle cx={cx} cy={cy} r={r} fill="none" stroke="#4338CA" strokeWidth="1.6" />
              </g>
            );
          })}
        </svg>
        <div className="flex items-center gap-2 text-[11px] font-mono text-ink-muted">
          {!spec.hideValueLabel && (
            <strong className="text-indigo-math font-semibold tabular-nums">
              {spec.numerator}/{spec.denominator}
            </strong>
          )}
          {spec.label && <span>{spec.label}</span>}
        </div>
      </div>
    );
  }

  if (spec.kind === 'fractionCompare') {
    const drawStrip = (
      y: number,
      num: number,
      den: number,
      fill: string,
      soft: string,
      label: string,
    ) => {
      const safeDen = Math.max(1, Math.min(20, den));
      const safeNum = Math.max(0, Math.min(safeDen, num));
      const w = 188;
      const cell = w / safeDen;
      return (
        <g>
          {Array.from({length: safeDen}, (_, i) => (
            <rect
              key={i}
              x={14 + i * cell + 0.4}
              y={y}
              width={Math.max(1, cell - 0.8)}
              height={24}
              rx={i === 0 || i === safeDen - 1 ? 3 : 0.8}
              fill={i < safeNum ? fill : soft}
              stroke="#CBD5E1"
              strokeWidth="0.9"
            />
          ))}
          <text
            x={210}
            y={y + 16}
            fill="#1E293B"
            fontSize="12"
            fontFamily="IBM Plex Mono, monospace"
            fontWeight="600"
          >
            {label}
          </text>
        </g>
      );
    };

    return (
      <div className={`${boxClass} gap-1.5`}>
        <svg
          viewBox="0 0 258 76"
          className={large ? 'w-full max-w-[18rem] h-auto' : 'w-full max-w-[16rem] h-auto'}
          role="img"
          aria-label="Bruchvergleich am Streifen"
        >
          {drawStrip(
            10,
            spec.leftNum,
            spec.leftDen,
            '#4338CA',
            '#EEF2FF',
            `${spec.leftNum}/${spec.leftDen}`,
          )}
          {drawStrip(
            42,
            spec.rightNum,
            spec.rightDen,
            '#15803D',
            '#ECFDF3',
            spec.hideRightLabel ? `?/${spec.rightDen}` : `${spec.rightNum}/${spec.rightDen}`,
          )}
        </svg>
        {spec.label && (
          <span className="text-[11px] font-mono text-ink-muted">{spec.label}</span>
        )}
      </div>
    );
  }

  if (spec.kind === 'numberLine') {
    const padX = 24;
    const width = 280;
    const span = Math.max(0.0001, spec.max - spec.min);
    const toX = (v: number) => padX + ((v - spec.min) / span) * (width - padX * 2);
    const tickCount = Math.min(24, Math.max(2, Math.round(span / Math.max(0.01, spec.step))));
    const ticks = Array.from({length: tickCount + 1}, (_, i) => spec.min + i * (span / tickCount));
    const mx = toX(Math.max(spec.min, Math.min(spec.max, spec.marker)));

    return (
      <div className={`${boxClass} gap-1.5`}>
        <svg
          viewBox={`0 0 ${width} 72`}
          className={large ? 'w-full max-w-[20rem] h-auto' : 'w-full max-w-[18rem] h-auto'}
          role="img"
          aria-label={spec.caption ?? 'Zahlenstrahl'}
        >
          <line x1={padX - 8} y1="40" x2={width - padX + 10} y2="40" stroke="#64748B" strokeWidth="1.8" />
          <polygon
            points={`${width - padX + 13},40 ${width - padX + 6},36 ${width - padX + 6},44`}
            fill="#64748B"
          />
          {ticks.map((val, i) => {
            const x = toX(val);
            const isMajor =
              Math.abs(val - Math.round(val)) < 1e-4 ||
              i === 0 ||
              i === ticks.length - 1;
            const showLabel =
              isMajor && (tickCount <= 10 || i % 2 === 0 || i === ticks.length - 1);
            return (
              <g key={i}>
                <line
                  x1={x}
                  y1={isMajor ? 33 : 36}
                  x2={x}
                  y2={isMajor ? 47 : 44}
                  stroke={isMajor ? '#334155' : '#94A3B8'}
                  strokeWidth={isMajor ? 1.6 : 1}
                />
                {showLabel && (
                  <text
                    x={x}
                    y="61"
                    textAnchor="middle"
                    fill="#475569"
                    fontSize="10"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {Number(val.toFixed(2)).toString().replace('.', ',')}
                  </text>
                )}
              </g>
            );
          })}

          {spec.secondMarker !== undefined && (
            <g>
              <circle
                cx={toX(Math.max(spec.min, Math.min(spec.max, spec.secondMarker)))}
                cy="40"
                r="4.5"
                fill="#15803D"
                stroke="#FFFFFF"
                strokeWidth="1.2"
              />
              {spec.secondLabel && (
                <text
                  x={toX(Math.max(spec.min, Math.min(spec.max, spec.secondMarker)))}
                  y="24"
                  textAnchor="middle"
                  fill="#15803D"
                  fontSize="10.5"
                  fontFamily="IBM Plex Mono, monospace"
                  fontWeight="700"
                >
                  {spec.secondLabel}
                </text>
              )}
            </g>
          )}

          <line x1={mx} y1="22" x2={mx} y2="35" stroke="#D96B38" strokeWidth="1.4" />
          <circle cx={mx} cy="40" r="5" fill="#D96B38" stroke="#FFFFFF" strokeWidth="1.4" />
          <text
            x={mx}
            y="16"
            textAnchor="middle"
            fill="#D96B38"
            fontSize="11"
            fontFamily="IBM Plex Mono, monospace"
            fontWeight="700"
          >
            {spec.markerLabel ?? '?'}
          </text>
        </svg>
        {spec.caption && (
          <span className="text-[11px] font-mono text-ink-muted">{spec.caption}</span>
        )}
      </div>
    );
  }

  if (spec.kind === 'balanceScale') {
    const renderPanItems = (cx: number, xCount: number, constVal: number) => {
      const blocks: {label: string; isX: boolean; w: number}[] = [];
      const absX = Math.min(4, Math.max(0, Math.round(xCount)));
      if (xCount > 4) {
        blocks.push({label: `${xCount}x`, isX: true, w: 34});
      } else {
        for (let i = 0; i < absX; i++) blocks.push({label: 'x', isX: true, w: 22});
      }
      if (constVal !== 0) {
        blocks.push({
          label: constVal > 0 ? `${constVal}` : `−${Math.abs(constVal)}`,
          isX: false,
          w: Math.max(24, String(Math.abs(constVal)).length * 8 + 14),
        });
      }
      const totalW = blocks.reduce((acc, b) => acc + b.w + 4, -4);
      let curX = cx - totalW / 2;
      return blocks.map((b, idx) => {
        const bx = curX;
        curX += b.w + 4;
        return (
          <g key={idx}>
            <rect
              x={bx}
              y={34}
              width={b.w}
              height={22}
              rx={4}
              fill={b.isX ? '#EEF2FF' : '#FDF1EB'}
              stroke={b.isX ? '#4338CA' : '#D96B38'}
              strokeWidth="1.5"
            />
            <text
              x={bx + b.w / 2}
              y={49}
              textAnchor="middle"
              fill={b.isX ? '#4338CA' : '#D96B38'}
              fontSize="11"
              fontFamily="IBM Plex Mono, monospace"
              fontWeight="700"
            >
              {b.label}
            </text>
          </g>
        );
      });
    };

    return (
      <div className={`${boxClass} gap-1.5`}>
        <svg
          viewBox="0 0 280 96"
          className={large ? 'w-full max-w-[20rem] h-auto' : 'w-full max-w-[17rem] h-auto'}
          role="img"
          aria-label="Gleichungswaage im Gleichgewicht"
        >
          {/* Base triangle */}
          <polygon points="140,68 122,90 158,90" fill="#F2F0EA" stroke="#64748B" strokeWidth="1.5" />
          <text
            x="140"
            y="85"
            textAnchor="middle"
            fill="#1E293B"
            fontSize="11"
            fontFamily="IBM Plex Mono, monospace"
            fontWeight="700"
          >
            =
          </text>
          {/* Beam */}
          <line x1="64" y1="64" x2="216" y2="64" stroke="#334155" strokeWidth="3" strokeLinecap="round" />
          <circle cx="140" cy="64" r="4" fill="#4338CA" />
          {/* Left & Right pans */}
          <line x1="26" y1="58" x2="108" y2="58" stroke="#334155" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="67" y1="58" x2="67" y2="64" stroke="#334155" strokeWidth="2" />
          <line x1="172" y1="58" x2="254" y2="58" stroke="#334155" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="213" y1="58" x2="213" y2="64" stroke="#334155" strokeWidth="2" />
          {renderPanItems(67, spec.leftX, spec.leftConst)}
          {renderPanItems(213, spec.rightX, spec.rightConst)}
        </svg>
        {spec.caption && (
          <span className="text-[11px] font-mono text-ink-muted">{spec.caption}</span>
        )}
      </div>
    );
  }

  if (spec.kind === 'angle') {
    const deg = Math.max(10, Math.min(170, spec.degrees));
    const rad = (deg * Math.PI) / 180;
    const cx = spec.variant === 'single' || !spec.variant ? 68 : 115;
    const cy = spec.variant === 'vertical' ? 62 : 90;
    const len = 76;
    const arcR = 30;
    const rx = cx + len * Math.cos(rad);
    const ry = cy - len * Math.sin(rad);
    const ax = cx + arcR * Math.cos(rad);
    const ay = cy - arcR * Math.sin(rad);
    const midRad = rad / 2;
    const lx = cx + (arcR + 18) * Math.cos(midRad);
    const ly = cy - (arcR + 15) * Math.sin(midRad);

    return (
      <div className={boxClass}>
        <svg
          viewBox="0 0 230 116"
          className={large ? 'w-full max-w-[16rem] h-auto' : 'w-full max-w-[13.5rem] h-auto'}
          role="img"
          aria-label={`Winkel ${spec.label}`}
        >
          {/* Main angle sector */}
          <path
            d={`M ${cx} ${cy} L ${cx + arcR} ${cy} A ${arcR} ${arcR} 0 0 0 ${ax.toFixed(1)} ${ay.toFixed(1)} Z`}
            fill="#EEF2FF"
            stroke="#4338CA"
            strokeWidth="1.4"
          />

          {spec.variant === 'supplementary' && (
            <>
              <path
                d={`M ${cx} ${cy} L ${ax.toFixed(1)} ${ay.toFixed(1)} A ${arcR} ${arcR} 0 0 0 ${cx - arcR} ${cy} Z`}
                fill="#FDF1EB"
                stroke="#D96B38"
                strokeWidth="1.4"
              />
              <line x1={cx - len} y1={cy} x2={cx} y2={cy} stroke="#1E293B" strokeWidth="2" strokeLinecap="round" />
              <text
                x={cx + (arcR + 18) * Math.cos((rad + Math.PI) / 2)}
                y={cy - (arcR + 14) * Math.sin((rad + Math.PI) / 2)}
                textAnchor="middle"
                fill="#D96B38"
                fontSize="11"
                fontFamily="IBM Plex Mono, monospace"
                fontWeight="700"
              >
                {spec.secondLabel ?? 'β = ?'}
              </text>
            </>
          )}

          {spec.variant === 'vertical' && (
            <>
              <path
                d={`M ${cx} ${cy} L ${cx - arcR} ${cy} A ${arcR} ${arcR} 0 0 0 ${(cx - arcR * Math.cos(rad)).toFixed(1)} ${(cy + arcR * Math.sin(rad)).toFixed(1)} Z`}
                fill="#FDF1EB"
                stroke="#D96B38"
                strokeWidth="1.4"
              />
              <line x1={cx - len} y1={cy} x2={cx} y2={cy} stroke="#1E293B" strokeWidth="2" strokeLinecap="round" />
              <line
                x1={cx}
                y1={cy}
                x2={cx - len * Math.cos(rad)}
                y2={cy + len * Math.sin(rad)}
                stroke="#1E293B"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <text
                x={cx - (arcR + 19) * Math.cos(midRad)}
                y={cy + (arcR + 16) * Math.sin(midRad)}
                textAnchor="middle"
                fill="#D96B38"
                fontSize="11"
                fontFamily="IBM Plex Mono, monospace"
                fontWeight="700"
              >
                {spec.secondLabel ?? 'γ = ?'}
              </text>
            </>
          )}

          {/* Rays */}
          <line x1={cx} y1={cy} x2={cx + len} y2={cy} stroke="#1E293B" strokeWidth="2" strokeLinecap="round" />
          <line x1={cx} y1={cy} x2={rx} y2={ry} stroke="#1E293B" strokeWidth="2" strokeLinecap="round" />
          <circle cx={cx} cy={cy} r="3.2" fill="#4338CA" />
          <text
            x={lx}
            y={ly}
            textAnchor="middle"
            fill="#4338CA"
            fontSize="11"
            fontFamily="IBM Plex Mono, monospace"
            fontWeight="700"
          >
            {spec.label}
          </text>
        </svg>
      </div>
    );
  }

  if (spec.kind === 'lShape') {
    return (
      <div className={boxClass}>
        <svg
          viewBox="0 0 240 132"
          className={large ? 'w-full max-w-[17rem] h-auto' : 'w-full max-w-[14rem] h-auto'}
          role="img"
          aria-label="Zusammengesetzte L-Fläche"
        >
          {/* Ghost cutout corner */}
          <rect
            x="126"
            y="22"
            width="64"
            height="42"
            fill="#FDF1EB"
            fillOpacity="0.6"
            stroke="#D96B38"
            strokeWidth="1.2"
            strokeDasharray="4 3"
          />
          {/* Main L polygon */}
          <polygon
            points="44,22 126,22 126,64 190,64 190,104 44,104"
            fill="#ECFDF3"
            stroke="#15803D"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {spec.showSplit && (
            <line
              x1="126"
              y1="64"
              x2="126"
              y2="104"
              stroke="#4338CA"
              strokeWidth="1.5"
              strokeDasharray="4 3"
            />
          )}
          {/* Labels */}
          <text x="117" y="121" textAnchor="middle" fill="#1E293B" fontSize="11.5" fontFamily="IBM Plex Mono, monospace" fontWeight="600">
            {spec.outerW}
          </text>
          <text x="36" y="66" textAnchor="end" fill="#1E293B" fontSize="11.5" fontFamily="IBM Plex Mono, monospace" fontWeight="600">
            {spec.outerH}
          </text>
          <text x="158" y="16" textAnchor="middle" fill="#D96B38" fontSize="10.5" fontFamily="IBM Plex Mono, monospace" fontWeight="600">
            {spec.cutW}
          </text>
          <text x="197" y="46" textAnchor="start" fill="#D96B38" fontSize="10.5" fontFamily="IBM Plex Mono, monospace" fontWeight="600">
            {spec.cutH}
          </text>
        </svg>
      </div>
    );
  }

  if (spec.kind === 'rectangle') {
    return (
      <div className={boxClass}>
        <svg viewBox="0 0 220 120" className={large ? 'w-full max-w-[16rem] h-auto' : 'w-full max-w-[12rem] h-auto'} role="img" aria-label="Rechteck Skizze">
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
        <svg viewBox="0 0 220 128" className={large ? 'w-full max-w-[16rem] h-auto' : 'w-full max-w-[12rem] h-auto'} role="img" aria-label="Dreieck Skizze">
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
        <svg viewBox="0 0 220 128" className={large ? 'w-full max-w-[16rem] h-auto' : 'w-full max-w-[12rem] h-auto'} role="img" aria-label="Rechtwinkliges Dreieck">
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
        <svg viewBox="0 0 220 124" className={large ? 'w-full max-w-[16rem] h-auto' : 'w-full max-w-[12rem] h-auto'} role="img" aria-label="Parallelogramm Skizze">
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
        <svg viewBox="0 0 220 128" className={large ? 'w-full max-w-[16rem] h-auto' : 'w-full max-w-[12rem] h-auto'} role="img" aria-label="Trapez Skizze">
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
        <svg viewBox="0 0 220 128" className={large ? 'w-full max-w-[16rem] h-auto' : 'w-full max-w-[12rem] h-auto'} role="img" aria-label="Raute Skizze">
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
        <svg viewBox="0 0 200 120" className={large ? 'w-full max-w-[14rem] h-auto' : 'w-full max-w-[11rem] h-auto'} role="img" aria-label="Kreis Skizze">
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
      <svg viewBox="0 0 200 128" className={large ? 'w-full max-w-[14rem] h-auto' : 'w-full max-w-[11rem] h-auto'} role="img" aria-label={`Koordinatensystem mit ${spec.label}`}>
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
