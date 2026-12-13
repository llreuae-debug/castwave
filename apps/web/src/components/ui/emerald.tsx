import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

export function SectionHeader({
  label,
  href,
  actionLabel,
  className,
}: {
  label: string;
  href?: string;
  actionLabel?: string;
  className?: string;
}) {
  return (
    <div className={cn('flex items-center justify-between gap-2', className)}>
      <h2 className="heading-display text-xs tracking-[0.14em]">{label}</h2>
      {href ? (
        <Link
          href={href}
          className="inline-flex items-center gap-1 text-xs font-medium text-copper-300 transition hover:text-copper-100"
        >
          {actionLabel && <span>{actionLabel}</span>}
          <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
        </Link>
      ) : (
        <ChevronRight className="h-4 w-4 text-copper-300/60" strokeWidth={1.5} aria-hidden="true" />
      )}
    </div>
  );
}

export function CopperMeterBar({
  label,
  valueLabel,
  percent,
}: {
  label: string;
  valueLabel: string;
  percent: number;
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-mono text-copper-100">{valueLabel}</span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-bg-deep">
        <div
          className="h-full rounded-full transition-all"
          style={{
            width: `${clamped}%`,
            background: 'var(--copper-grad)',
          }}
        />
      </div>
    </div>
  );
}
