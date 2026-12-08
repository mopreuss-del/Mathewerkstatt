import {useCallback, useEffect, useLayoutEffect, useRef, type ReactNode} from 'react';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: ReactNode;
  badge?: number;
}

interface GlassSegmentedControlProps<T extends string> {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (next: T) => void;
  ariaLabel: string;
  size?: 'xs' | 'sm' | 'md';
  tone?: 'light' | 'ink';
  className?: string;
}

/**
 * Reusable Liquid Glass segmented control with a smoothly gliding specular
 * lens thumb measured via ResizeObserver and updated via direct DOM transform
 * (zero React re-renders or layout-thrashing loops).
 */
export function GlassSegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  size = 'sm',
  tone = 'light',
  className = '',
}: GlassSegmentedControlProps<T>) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const thumbRef = useRef<HTMLSpanElement | null>(null);
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const hasMeasuredRef = useRef<boolean>(false);

  const syncThumb = useCallback(
    (instant = false) => {
      const thumb = thumbRef.current;
      const activeBtn = btnRefs.current[value];
      if (!thumb || !activeBtn) return;

      const x = activeBtn.offsetLeft;
      const w = activeBtn.offsetWidth;
      if (w <= 0) return;

      if (instant) {
        const prev = thumb.style.transition;
        thumb.style.transition = 'none';
        thumb.style.width = `${w}px`;
        thumb.style.transform = `translate3d(${x}px, 0, 0)`;
        thumb.style.opacity = '1';
        void thumb.offsetWidth;
        thumb.style.transition = prev;
      } else {
        thumb.style.width = `${w}px`;
        thumb.style.transform = `translate3d(${x}px, 0, 0)`;
        thumb.style.opacity = '1';
      }
    },
    [value],
  );

  useLayoutEffect(() => {
    syncThumb(!hasMeasuredRef.current);
    hasMeasuredRef.current = true;
  }, [syncThumb, options.length]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const ro = new ResizeObserver(() => syncThumb(true));
    ro.observe(track);
    const onResize = () => syncThumb(true);
    window.addEventListener('resize', onResize);
    let cancelled = false;
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        if (!cancelled) syncThumb(true);
      });
    }
    return () => {
      cancelled = true;
      ro.disconnect();
      window.removeEventListener('resize', onResize);
    };
  }, [syncThumb]);

  const paddingClass =
    size === 'xs'
      ? 'p-0.5 rounded-[10px]'
      : size === 'md'
        ? 'p-1 rounded-2xl'
        : 'p-1 rounded-xl';

  const thumbRadiusClass =
    size === 'xs'
      ? 'top-0.5 bottom-0.5 rounded-[8px]'
      : size === 'md'
        ? 'top-1 bottom-1 rounded-xl'
        : 'top-1 bottom-1 rounded-[9px]';

  const btnSizeClass =
    size === 'xs'
      ? 'px-2.5 py-1 text-[11px] rounded-[8px]'
      : size === 'md'
        ? 'px-3.5 py-1.5 text-xs rounded-xl'
        : 'px-2.5 sm:px-3 py-1 text-xs rounded-[9px]';

  return (
    <div
      ref={trackRef}
      role="group"
      aria-label={ariaLabel}
      className={`relative inline-flex items-center glass-track select-none max-w-full overflow-x-auto no-scrollbar ${paddingClass} ${className}`}
    >
      <span
        ref={thumbRef}
        aria-hidden="true"
        className={`pointer-events-none absolute left-0 opacity-0 ${thumbRadiusClass} ${
          tone === 'ink' ? 'glass-thumb-ink' : 'glass-thumb'
        }`}
      />
      {options.map((opt) => {
        const active = opt.value === value;
        const textClass =
          tone === 'ink'
            ? active
              ? 'text-white'
              : 'text-ink-muted hover:text-ink'
            : active
              ? 'text-ink'
              : 'text-ink-muted hover:text-ink';
        return (
          <button
            key={opt.value}
            ref={(el) => {
              btnRefs.current[opt.value] = el;
            }}
            type="button"
            onClick={() => onChange(opt.value)}
            aria-pressed={active}
            className={`relative z-10 inline-flex items-center justify-center gap-1.5 font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${btnSizeClass} ${textClass}`}
          >
            {opt.icon}
            <span>{opt.label}</span>
            {typeof opt.badge === 'number' && opt.badge > 0 && (
              <span
                className={`font-mono tabular-nums text-[10px] font-semibold ${
                  active ? 'text-accent' : 'text-ink-subtle'
                }`}
              >
                {opt.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
