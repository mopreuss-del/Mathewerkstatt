import type {SolidKind} from '../types/math';

interface SolidSvgPreviewProps {
  solid: SolidKind;
  unfolded?: boolean;
  unitGrid?: boolean;
  className?: string;
}

const FILL_SIDE = 'rgba(219, 234, 254, 0.56)';
const FILL_SIDE_ALT = 'rgba(191, 219, 254, 0.44)';
const FILL_BASE = 'rgba(209, 250, 229, 0.58)';
const EDGE_INDIGO = '#4338CA';
const EDGE_BASE = '#15803D';
const EDGE_HEIGHT = '#D96B38';
const EDGE_BACK = 'rgba(99, 102, 241, 0.42)';

export function SolidSvgPreview({
  solid,
  unfolded = false,
  unitGrid = false,
  className = 'w-full h-full',
}: SolidSvgPreviewProps) {
  return (
    <svg
      viewBox="0 0 180 120"
      className={className}
      fill="none"
      aria-hidden="true"
    >
      {/* Subtle contact shadow */}
      <ellipse cx="90" cy="100" rx="48" ry="10" fill="rgba(30, 41, 59, 0.06)" />

      {solid === 'cube' && unfolded && (
        <g strokeLinejoin="round" strokeWidth="1.6">
          {/* Classic flat isometric-ish cube cross net */}
          <rect x="74" y="20" width="24" height="24" fill={FILL_SIDE} stroke={EDGE_INDIGO} />
          <rect x="50" y="44" width="24" height="24" fill={FILL_SIDE_ALT} stroke={EDGE_INDIGO} />
          <rect x="74" y="44" width="24" height="24" fill={FILL_BASE} stroke={EDGE_BASE} />
          <rect x="98" y="44" width="24" height="24" fill={FILL_SIDE_ALT} stroke={EDGE_INDIGO} />
          <rect x="122" y="44" width="24" height="24" fill={FILL_SIDE} stroke={EDGE_INDIGO} />
          <rect x="74" y="68" width="24" height="24" fill={FILL_SIDE} stroke={EDGE_INDIGO} />
        </g>
      )}

      {solid === 'cube' && !unfolded && (
        <g strokeLinejoin="round" strokeWidth="1.7">
          {/* Hidden edges */}
          <line x1="90" y1="22" x2="90" y2="66" stroke={EDGE_BACK} strokeDasharray="3 2.5" strokeWidth="1.2" />
          <line x1="54" y1="84" x2="90" y2="66" stroke={EDGE_BACK} strokeDasharray="3 2.5" strokeWidth="1.2" />
          <line x1="126" y1="84" x2="90" y2="66" stroke={EDGE_BACK} strokeDasharray="3 2.5" strokeWidth="1.2" />
          {/* Base tint */}
          <polygon points="90,66 126,84 90,102 54,84" fill={FILL_BASE} stroke={EDGE_BASE} strokeWidth="1.3" />
          {/* Left, right, top glass faces */}
          <polygon points="54,40 90,58 90,102 54,84" fill={FILL_SIDE} stroke={EDGE_INDIGO} />
          <polygon points="90,58 126,40 126,84 90,102" fill={FILL_SIDE_ALT} stroke={EDGE_INDIGO} />
          <polygon points="90,22 126,40 90,58 54,40" fill={FILL_SIDE} stroke={EDGE_INDIGO} />
          {unitGrid && (
            <g stroke="rgba(67, 56, 202, 0.35)" strokeWidth="0.9">
              <line x1="66" y1="46" x2="66" y2="90" />
              <line x1="78" y1="52" x2="78" y2="96" />
              <line x1="102" y1="52" x2="102" y2="96" />
              <line x1="114" y1="46" x2="114" y2="90" />
              <line x1="54" y1="55" x2="90" y2="73" />
              <line x1="54" y1="70" x2="90" y2="88" />
              <line x1="90" y1="73" x2="126" y2="55" />
              <line x1="90" y1="88" x2="126" y2="70" />
              <line x1="66" y1="46" x2="102" y2="28" />
              <line x1="78" y1="52" x2="114" y2="34" />
              <line x1="78" y1="28" x2="114" y2="46" />
              <line x1="66" y1="34" x2="102" y2="52" />
            </g>
          )}
        </g>
      )}

      {solid === 'cuboid' && (
        <g strokeLinejoin="round" strokeWidth="1.7">
          <line x1="78" y1="28" x2="78" y2="64" stroke={EDGE_BACK} strokeDasharray="3 2.5" strokeWidth="1.2" />
          <line x1="42" y1="80" x2="78" y2="64" stroke={EDGE_BACK} strokeDasharray="3 2.5" strokeWidth="1.2" />
          <line x1="138" y1="82" x2="78" y2="64" stroke={EDGE_BACK} strokeDasharray="3 2.5" strokeWidth="1.2" />
          <polygon points="78,64 138,82 102,98 42,80" fill={FILL_BASE} stroke={EDGE_BASE} strokeWidth="1.3" />
          <polygon points="42,44 102,62 102,98 42,80" fill={FILL_SIDE} stroke={EDGE_INDIGO} />
          <polygon points="102,62 138,46 138,82 102,98" fill={FILL_SIDE_ALT} stroke={EDGE_INDIGO} />
          <polygon points="78,28 138,46 102,62 42,44" fill={FILL_SIDE} stroke={EDGE_INDIGO} />
        </g>
      )}

      {solid === 'triangularPrism' && (
        <g strokeLinejoin="round" strokeWidth="1.7">
          <line x1="90" y1="22" x2="90" y2="68" stroke={EDGE_BACK} strokeDasharray="3 2.5" strokeWidth="1.2" />
          <polygon points="52,88 128,88 90,68" fill={FILL_BASE} stroke={EDGE_BASE} strokeWidth="1.3" />
          <polygon points="52,40 90,22 90,68 52,88" fill={FILL_SIDE} stroke={EDGE_INDIGO} />
          <polygon points="90,22 128,40 128,88 90,68" fill={FILL_SIDE_ALT} stroke={EDGE_INDIGO} />
          <polygon points="52,40 128,40 128,88 52,88" fill="rgba(219, 234, 254, 0.32)" stroke={EDGE_INDIGO} />
          <polygon points="52,40 128,40 90,22" fill={FILL_SIDE} stroke={EDGE_INDIGO} />
        </g>
      )}

      {solid === 'pentagonalPrism' && (
        <g strokeLinejoin="round" strokeWidth="1.6">
          <polygon points="64,92 116,92 130,78 90,67 50,78" fill={FILL_BASE} stroke={EDGE_BASE} strokeWidth="1.2" />
          <polygon points="50,36 64,50 64,92 50,78" fill={FILL_SIDE} stroke={EDGE_INDIGO} />
          <polygon points="64,50 116,50 116,92 64,92" fill={FILL_SIDE_ALT} stroke={EDGE_INDIGO} />
          <polygon points="116,50 130,36 130,78 116,92" fill={FILL_SIDE} stroke={EDGE_INDIGO} />
          <polygon points="64,50 116,50 130,36 90,24 50,36" fill={FILL_SIDE} stroke={EDGE_INDIGO} />
        </g>
      )}

      {solid === 'hexagonalPrism' && (
        <g strokeLinejoin="round" strokeWidth="1.6">
          <polygon points="68,94 112,94 132,81 112,68 68,68 48,81" fill={FILL_BASE} stroke={EDGE_BASE} strokeWidth="1.2" />
          <polygon points="48,38 68,51 68,94 48,81" fill={FILL_SIDE} stroke={EDGE_INDIGO} />
          <polygon points="68,51 112,51 112,94 68,94" fill={FILL_SIDE_ALT} stroke={EDGE_INDIGO} />
          <polygon points="112,51 132,38 132,81 112,94" fill={FILL_SIDE} stroke={EDGE_INDIGO} />
          <polygon points="68,51 112,51 132,38 112,25 68,25 48,38" fill={FILL_SIDE} stroke={EDGE_INDIGO} />
        </g>
      )}

      {solid === 'tetrahedron' && (
        <g strokeLinejoin="round" strokeWidth="1.7">
          <line x1="90" y1="20" x2="90" y2="79" stroke={EDGE_HEIGHT} strokeDasharray="3 2.5" strokeWidth="1.3" />
          <polygon points="48,90 132,90 100,68" fill={FILL_BASE} stroke={EDGE_BASE} strokeWidth="1.2" strokeDasharray="3 2.5" />
          <polygon points="90,20 48,90 132,90" fill={FILL_SIDE} stroke={EDGE_INDIGO} />
          <polygon points="90,20 132,90 100,68" fill={FILL_SIDE_ALT} stroke={EDGE_INDIGO} strokeOpacity="0.55" />
        </g>
      )}

      {solid === 'squarePyramid' && (
        <g strokeLinejoin="round" strokeWidth="1.7">
          <polygon points="90,68 132,84 90,100 48,84" fill={FILL_BASE} stroke={EDGE_BASE} strokeWidth="1.3" />
          <line x1="90" y1="18" x2="90" y2="84" stroke={EDGE_HEIGHT} strokeDasharray="3 2.5" strokeWidth="1.4" />
          <line x1="90" y1="18" x2="90" y2="68" stroke={EDGE_BACK} strokeDasharray="3 2.5" strokeWidth="1.2" />
          <polygon points="90,18 48,84 90,100" fill={FILL_SIDE} stroke={EDGE_INDIGO} />
          <polygon points="90,18 90,100 132,84" fill={FILL_SIDE_ALT} stroke={EDGE_INDIGO} />
        </g>
      )}

      {solid === 'cylinder' && (
        <g strokeLinejoin="round" strokeWidth="1.7">
          <ellipse cx="90" cy="86" rx="34" ry="12" fill={FILL_BASE} stroke={EDGE_BASE} />
          <path d="M56,34 L56,86 A34,12 0 0,0 124,86 L124,34 Z" fill={FILL_SIDE} stroke={EDGE_INDIGO} />
          <line x1="90" y1="34" x2="90" y2="86" stroke={EDGE_HEIGHT} strokeDasharray="3 2.5" strokeWidth="1.3" />
          <ellipse cx="90" cy="34" rx="34" ry="12" fill={FILL_SIDE_ALT} stroke={EDGE_INDIGO} />
          <line x1="90" y1="86" x2="124" y2="86" stroke={EDGE_BASE} strokeWidth="1.4" />
        </g>
      )}

      {solid === 'cone' && (
        <g strokeLinejoin="round" strokeWidth="1.7">
          <ellipse cx="90" cy="88" rx="36" ry="12" fill={FILL_BASE} stroke={EDGE_BASE} />
          <path d="M90,18 L54,88 A36,12 0 0,0 126,88 Z" fill={FILL_SIDE} stroke={EDGE_INDIGO} />
          <line x1="90" y1="18" x2="90" y2="88" stroke={EDGE_HEIGHT} strokeDasharray="3 2.5" strokeWidth="1.4" />
          <line x1="90" y1="88" x2="126" y2="88" stroke={EDGE_BASE} strokeWidth="1.4" />
        </g>
      )}

      {solid === 'coneFrustum' && (
        <g strokeLinejoin="round" strokeWidth="1.7">
          <ellipse cx="90" cy="88" rx="40" ry="13" fill={FILL_BASE} stroke={EDGE_BASE} />
          <path d="M68,34 L50,88 A40,13 0 0,0 130,88 L112,34 Z" fill={FILL_SIDE} stroke={EDGE_INDIGO} />
          <line x1="90" y1="34" x2="90" y2="88" stroke={EDGE_HEIGHT} strokeDasharray="3 2.5" strokeWidth="1.3" />
          <ellipse cx="90" cy="34" rx="22" ry="8" fill={FILL_SIDE_ALT} stroke={EDGE_INDIGO} />
          <line x1="90" y1="88" x2="130" y2="88" stroke={EDGE_BASE} strokeWidth="1.3" />
          <line x1="90" y1="34" x2="112" y2="34" stroke={EDGE_INDIGO} strokeWidth="1.3" />
        </g>
      )}

      {solid === 'pyramidFrustum' && (
        <g strokeLinejoin="round" strokeWidth="1.7">
          <polygon points="90,68 136,84 90,100 44,84" fill={FILL_BASE} stroke={EDGE_BASE} strokeWidth="1.3" />
          <polygon points="44,84 90,100 90,46 66,38" fill={FILL_SIDE} stroke={EDGE_INDIGO} />
          <polygon points="90,100 136,84 114,38 90,46" fill={FILL_SIDE_ALT} stroke={EDGE_INDIGO} />
          <polygon points="90,30 114,38 90,46 66,38" fill={FILL_SIDE} stroke={EDGE_INDIGO} />
          <line x1="90" y1="38" x2="90" y2="84" stroke={EDGE_HEIGHT} strokeDasharray="3 2.5" strokeWidth="1.3" />
        </g>
      )}

      {solid === 'sphere' && (
        <g strokeWidth="1.6">
          <circle cx="90" cy="58" r="38" fill={FILL_SIDE} stroke={EDGE_INDIGO} />
          <ellipse cx="90" cy="58" rx="38" ry="12" fill="rgba(209, 250, 229, 0.25)" stroke={EDGE_BASE} />
          <ellipse cx="90" cy="58" rx="14" ry="38" stroke="rgba(67, 56, 202, 0.45)" />
          <line x1="90" y1="58" x2="128" y2="58" stroke={EDGE_BASE} strokeWidth="1.5" />
          <circle cx="90" cy="58" r="2.5" fill={EDGE_BASE} />
        </g>
      )}

      {solid === 'doubleCube' && (
        <g strokeLinejoin="round" strokeWidth="1.6">
          {/* Left cube */}
          <polygon points="36,48 72,62 72,96 36,82" fill={FILL_SIDE} stroke={EDGE_INDIGO} />
          <polygon points="62,34 98,48 72,62 36,48" fill={FILL_SIDE} stroke={EDGE_INDIGO} />
          {/* Shared orange seam */}
          <polygon points="72,62 98,48 98,82 72,96" fill="rgba(217, 107, 56, 0.28)" stroke={EDGE_HEIGHT} strokeDasharray="3 2" />
          {/* Right cube */}
          <polygon points="72,62 108,76 108,108 72,96" fill={FILL_SIDE} stroke={EDGE_INDIGO} />
          <polygon points="108,76 134,62 134,94 108,108" fill={FILL_SIDE_ALT} stroke={EDGE_INDIGO} />
          <polygon points="98,48 134,62 108,76 72,62" fill={FILL_SIDE} stroke={EDGE_INDIGO} />
        </g>
      )}

      {solid === 'lComposite' && (
        <g strokeLinejoin="round" strokeWidth="1.6">
          {/* Bottom left + right */}
          <polygon points="48,62 80,74 80,100 48,88" fill={FILL_SIDE} stroke={EDGE_INDIGO} />
          <polygon points="80,74 112,86 112,110 80,100" fill={FILL_SIDE} stroke={EDGE_INDIGO} />
          <polygon points="112,86 134,74 134,98 112,110" fill={FILL_SIDE_ALT} stroke={EDGE_INDIGO} />
          <polygon points="102,62 134,74 112,86 80,74" fill={FILL_SIDE} stroke={EDGE_INDIGO} />
          {/* Top left block */}
          <polygon points="48,36 80,48 80,74 48,62" fill={FILL_SIDE} stroke={EDGE_INDIGO} />
          <polygon points="80,48 102,36 102,62 80,74" fill={FILL_SIDE_ALT} stroke={EDGE_INDIGO} />
          <polygon points="70,24 102,36 80,48 48,36" fill={FILL_SIDE} stroke={EDGE_INDIGO} />
          {/* Seam highlight */}
          <line x1="48" y1="62" x2="80" y2="74" stroke={EDGE_HEIGHT} strokeDasharray="2.5 2" />
          <line x1="80" y1="74" x2="80" y2="100" stroke={EDGE_HEIGHT} strokeDasharray="2.5 2" />
        </g>
      )}
    </svg>
  );
}
