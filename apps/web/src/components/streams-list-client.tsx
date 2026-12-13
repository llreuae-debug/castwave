'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Film, Plus, Radio, Tv } from 'lucide-react';
import { listStreamsAction, type StreamSummaryDTO } from '@/server/actions/streams';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { StatusBadge } from './status-badge';
import { GlassTabs } from './ui/glass-tabs';

function formatInTimezone(iso: string | null, tz: string): string {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: tz,
      timeZoneName: 'short',
    }).format(new Date(iso));
  } catch {
    return new Date(iso).toLocaleString();
  }
}

export function StreamsListClient({
  initialUpcoming,
  initialPast,
  workspaceId,
}: {
  initialUpcoming: StreamSummaryDTO[];
  initialPast: StreamSummaryDTO[];
  workspaceId: string;
}) {
  const [tab, setTab] = useState<'upcoming' | 'past'>('upcoming');
  const [upcoming, setUpcoming] = useState<StreamSummaryDTO[]>(initialUpcoming);
  const [past, setPast] = useState<StreamSummaryDTO[]>(initialPast);

  const items = tab === 'upcoming' ? upcoming : past;

  // Live status updates: Supabase Realtime when configured + polling fallback
  useEffect(() => {
    const activeIds = upcoming
      .filter((s) => ['scheduled', 'starting', 'live', 'ending'].includes(s.status))
      .map((s) => s.id);

    const refreshBoth = async () => {
      const [u, p] = await Promise.all([
        listStreamsAction('upcoming'),
        listStreamsAction('past'),
      ]);
      setUpcoming(u);
      setPast(p);
    };

    const supabase = getSupabaseBrowserClient();
    const channel = supabase
      ? supabase
          .channel(`streams-${workspaceId}`)
          .on(
            'postgres_changes',
            {
              event: 'UPDATE',
              schema: 'public',
              table: 'streams',
              filter: `workspace_id=eq.${workspaceId}`,
            },
            () => {
              void refreshBoth();
            }
          )
          .subscribe()
      : null;

    const timer =
      activeIds.length > 0
        ? setInterval(async () => {
            try {
              const res = await fetch(`/api/streams/status?ids=${activeIds.join(',')}`);
              if (!res.ok) return;
              const data = (await res.json()) as {
                streams: Array<{ id: string; status: string }>;
              };
              const changed = data.streams.some((u) => {
                const cur = upcoming.find((x) => x.id === u.id);
                return cur && cur.status !== u.status;
              });
              if (changed) {
                await refreshBoth();
              }
            } catch {
              // ignore transient poll errors
            }
          }, 2000)
        : null;

    return () => {
      if (timer) clearInterval(timer);
      if (channel && supabase) void supabase.removeChannel(channel);
    };
  }, [upcoming, workspaceId]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Streams</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Track upcoming schedules, live broadcasts, and past recordings.
          </p>
        </div>

        <Link
          href="/streams/new"
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
        >
          <Plus className="h-4 w-4" />
          <span>New Stream</span>
        </Link>
      </div>

      <div>
        <GlassTabs
          value={tab}
          onChange={setTab}
          options={[
            { id: 'upcoming', label: `Upcoming (${upcoming.length})` },
            { id: 'past', label: `Past (${past.length})` },
          ]}
        />
      </div>

      {items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Tv className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-lg font-semibold">
            {tab === 'upcoming' ? 'No upcoming streams' : 'No past streams yet'}
          </h2>
          <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
            {tab === 'upcoming'
              ? 'Schedule a pre-recorded video to broadcast across your connected destinations.'
              : 'Completed and failed broadcasts will appear here.'}
          </p>
          {tab === 'upcoming' && (
            <Link
              href="/streams/new"
              className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
            >
              <Plus className="h-4 w-4" />
              <span>Schedule Stream</span>
            </Link>
          )}
        </div>
      ) : (
        <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
          {items.map((stream) => (
            <Link
              key={stream.id}
              href={`/streams/${stream.id}`}
              className="flex flex-col justify-between gap-3 p-4 transition hover:bg-muted/40 sm:flex-row sm:items-center"
            >
              <div className="flex items-start gap-3 min-w-0">
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                  <Film className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate font-medium">{stream.title}</span>
                    <StatusBadge status={stream.status} />
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {formatInTimezone(stream.scheduledAt ?? stream.startedAt, stream.timezone)} ·{' '}
                    {stream.quality}p
                  </p>
                  {stream.failureReason && (
                    <p className="mt-1 text-xs text-destructive">{stream.failureReason}</p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {stream.destinations.map((d) => (
                  <span
                    key={d.id}
                    className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-0.5 text-xs"
                  >
                    <Radio className="h-3 w-3 text-primary" />
                    <span>{d.displayName}</span>
                  </span>
                ))}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
