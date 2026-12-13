'use client';

import { cn } from '@/lib/utils';

const STATUS_STYLES: Record<string, string> = {
  draft: 'border border-border bg-bg-deep/70 text-copper-300',
  scheduled: 'border border-copper-500/40 bg-copper-500/15 text-copper-100',
  starting: 'border border-[#F5B54A]/40 bg-[#F5B54A]/15 text-[#F5B54A]',
  live: 'border border-[#E5484D]/50 bg-[#E5484D]/20 text-[#FF8A8E]',
  ending: 'border border-[#F5B54A]/40 bg-[#F5B54A]/15 text-[#F5B54A]',
  ended: 'border border-border bg-bg-deep/60 text-muted-foreground',
  failed: 'border border-[#E5484D]/40 bg-[#E5484D]/15 text-[#FF8A8E]',
  cancelled: 'border border-border bg-bg-deep/40 text-muted-foreground',
  connected: 'border border-[#3DD68C]/40 bg-[#3DD68C]/15 text-[#3DD68C]',
  expired: 'border border-[#E5484D]/40 bg-[#E5484D]/15 text-[#FF8A8E]',
  preparing: 'border border-[#F5B54A]/40 bg-[#F5B54A]/15 text-[#F5B54A]',
  ready: 'border border-[#3DD68C]/40 bg-[#3DD68C]/15 text-[#3DD68C]',
  processing: 'border border-[#F5B54A]/40 bg-[#F5B54A]/15 text-[#F5B54A]',
  uploading: 'border border-copper-500/40 bg-copper-500/15 text-copper-100',
  pending: 'border border-border bg-bg-deep/50 text-muted-foreground',
};

const LABELS: Record<string, string> = {
  draft: 'Draft',
  scheduled: 'Scheduled',
  starting: 'Starting',
  live: 'Live',
  ending: 'Ending',
  ended: 'Ended',
  failed: 'Failed',
  cancelled: 'Cancelled',
  connected: 'Connected',
  expired: 'Expired',
  preparing: 'Preparing',
  ready: 'Ready',
  processing: 'Processing',
  uploading: 'Uploading',
  pending: 'Pending',
};

export function StatusBadge({ status }: { status: string }) {
  const key = status.toLowerCase();
  return (
    <span
      data-testid="status-badge"
      data-status={key}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium tracking-wide',
        STATUS_STYLES[key] ?? STATUS_STYLES.draft
      )}
    >
      {key === 'live' && (
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#E5484D]" />
      )}
      {LABELS[key] ?? status}
    </span>
  );
}
