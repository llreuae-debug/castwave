'use client';

import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

export interface GlassTabOption<T extends string = string> {
  id: T;
  label: string;
  badge?: string;
  icon?: React.ReactNode;
}

export function GlassTabs<T extends string = string>({
  options,
  value,
  onChange,
  variant = 'dark',
  fullWidth = false,
  className,
}: {
  options: Array<GlassTabOption<T>>;
  value: T;
  onChange: (next: T) => void;
  variant?: 'dark' | 'light';
  fullWidth?: boolean;
  className?: string;
}) {
  const filterId = useId().replace(/:/g, '');
  const trackRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [lens, setLens] = useState<{ left: number; width: number; ready: boolean }>({
    left: 5,
    width: 0,
    ready: false,
  });
  const [wobbleTick, setWobbleTick] = useState(0);
  const prevValueRef = useRef<T>(value);

  const measure = () => {
    const idx = options.findIndex((o) => o.id === value);
    const btn = btnRefs.current[idx];
    if (!btn) return;
    setLens({
      left: btn.offsetLeft,
      width: btn.offsetWidth,
      ready: true,
    });
  };

  useLayoutEffect(() => {
    measure();
    if (prevValueRef.current !== value) {
      prevValueRef.current = value;
      setWobbleTick((t) => t + 1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, options.length]);

  useEffect(() => {
    if (!trackRef.current || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(trackRef.current);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, options.length]);

  const handleKeyDown = (e: React.KeyboardEvent, idx: number) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      const next = options[(idx + 1) % options.length];
      if (next) onChange(next.id);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      const prev = options[(idx - 1 + options.length) % options.length];
      if (prev) onChange(prev.id);
    }
  };

  return (
    <div
      ref={trackRef}
      role="group"
      className={cn(
        'glass-track',
        variant === 'light' && 'glass-track--light',
        fullWidth && 'flex w-full',
        className
      )}
    >
      {/* Inline SVG liquid refraction filter bending the track under the lens rim */}
      <svg width="0" height="0" className="pointer-events-none absolute" aria-hidden="true">
        <defs>
          <filter id={`glass-lens-${filterId}`} x="-10%" y="-10%" width="120%" height="120%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.015 0.04"
              numOctaves="2"
              seed="5"
              result="noise"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="noise"
              scale="6"
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </defs>
      </svg>

      {/* Refracting Liquid Glass Lens */}
      {lens.ready && lens.width > 0 && (
        <div
          aria-hidden="true"
          className="glass-lens"
          style={{
            width: `${lens.width}px`,
            transform: `translate3d(${lens.left}px, 0, 0)`,
          }}
        >
          <div
            key={wobbleTick}
            data-wobbling={wobbleTick > 0 ? 'true' : 'false'}
            className="glass-lens-body"
          >
            <span
              className="glass-lens-rainbow"
              style={{ filter: `url(#glass-lens-${filterId})` }}
            />
            <span className="glass-lens-glint" />
          </div>
        </div>
      )}

      {/* Tab buttons — label darkens when covered by the glass lens */}
      {options.map((opt, idx) => {
        const active = opt.id === value;
        return (
          <button
            key={opt.id}
            ref={(el) => {
              btnRefs.current[idx] = el;
            }}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(opt.id)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            className={cn(
              'relative z-10 inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors duration-200 sm:text-sm',
              fullWidth && 'flex-1',
              active
                ? 'text-ink'
                : variant === 'light'
                  ? 'text-ink-muted hover:text-ink'
                  : 'text-copper-300/85 hover:text-copper-100'
            )}
          >
            {opt.icon}
            <span className="whitespace-nowrap">{opt.label}</span>
            {opt.badge && (
              <span
                className={cn(
                  'rounded-full px-1.5 py-0.5 text-[10px] font-bold',
                  active ? 'bg-ink/15 text-ink' : 'bg-copper-500/20 text-copper-100'
                )}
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
