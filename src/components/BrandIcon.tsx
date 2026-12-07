import {useId} from 'react';

interface BrandIconProps {
  className?: string;
}

const TOOTH_ANGLES = [30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330];

export function BrandIcon({className = 'w-8 h-8'}: BrandIconProps) {
  const maskId = useId();

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 200 200"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="200" height="200">
          <rect x="0" y="0" width="200" height="200" fill="white" />
          <polygon points="82,4 118,4 111.5,64 88.5,64" fill="black" />
        </mask>
      </defs>

      <g fill="#FF6600">
        <g mask={`url(#${maskId})`}>
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M100 29A71 71 0 1 0 100 171A71 71 0 1 0 100 29ZM100 50A50 50 0 1 1 100 150A50 50 0 1 1 100 50Z"
          />
          {TOOTH_ANGLES.map((deg) => (
            <g key={deg} transform={`rotate(${deg} 100 100)`}>
              <path d="M88.5 34L90.8 14.2Q91.2 12 93.4 12H106.6Q108.8 12 109.2 14.2L111.5 34Z" />
            </g>
          ))}
        </g>

        <g transform="rotate(45 100 100)">
          <rect x="93.5" y="42" width="13" height="29" />
          <rect x="93.5" y="129" width="13" height="29" />
        </g>
        <g transform="rotate(135 100 100)">
          <rect x="93.5" y="42" width="13" height="29" />
          <rect x="93.5" y="129" width="13" height="29" />
        </g>

        <path d="M89.2 13Q89 10 92.5 10H107.5Q111 10 110.8 13L105.6 56.5Q105.3 59 102.8 59H97.2Q94.7 59 94.4 56.5Z" />

        <circle cx="100" cy="76" r="10" />
        <rect x="61" y="92" width="78" height="16" rx="4" />
        <circle cx="100" cy="124" r="10" />
      </g>
    </svg>
  );
}
