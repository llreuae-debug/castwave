'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Trash2, XCircle } from 'lucide-react';
import {
  cancelStreamAction,
  deleteStreamAction,
  getStreamAction,
} from '@/server/actions/streams';
import { StatusBadge } from './status-badge';

type StreamDetail = NonNullable<Awaited<ReturnType<typeof getStreamAction>>>;

export function StreamDetailClient({ initial }: { initial: StreamDetail }) {
  const router = useRouter();
  const [stream, setStream] = useState<StreamDetail>(initial);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!['scheduled', 'starting', 'live', 'ending'].includes(stream.status)) return;
    const timer = setInterval(async () => {
      const updated = await getStreamAction(stream.id);
      if (updated) setStream(updated);
    }, 2000);
    return () => clearInterval(timer);
  }, [stream.id, stream.status]);

  const handleCancel = async () => {
    setBusy(true);
    try {
      const res = await cancelStreamAction(stream.id);
      if (res.ok) {
        const updated = await getStreamAction(stream.id);
        if (updated) setStream(updated);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    setBusy(true);
    try {
      const res = await deleteStreamAction(stream.id);
      if (res.ok) {
        router.push('/streams');
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <Link
        href="/streams"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to Streams</span>
      </Link>

      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-card p-6 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight">{stream.title}</h1>
            <StatusBadge status={stream.status} />
          </div>
          {stream.description && (
            <p className="mt-1 text-sm text-muted-foreground">{stream.description}</p>
          )}
          <p className="mt-2 text-xs text-muted-foreground">
            Source: {stream.source} · {stream.quality}p · Timezone: {stream.timezone}
          </p>
          {stream.failureReason && (
            <p className="mt-2 text-sm text-destructive">{stream.failureReason}</p>
          )}
        </div>

        <div className="flex items-center gap-2">
          {['draft', 'scheduled'].includes(stream.status) && (
            <button
              type="button"
              disabled={busy}
              onClick={handleCancel}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-muted"
            >
              <XCircle className="h-4 w-4" />
              <span>Cancel</span>
            </button>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={handleDelete}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm font-medium text-destructive hover:bg-muted"
          >
            <Trash2 className="h-4 w-4" />
            <span>Delete</span>
          </button>
        </div>
      </div>

      {/* Per-destination status */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          Destinations
        </h2>
        <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
          {stream.destinations.map((d) => (
            <div key={d.id} className="flex items-center justify-between gap-3 p-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-medium">{d.displayName}</p>
                  <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium uppercase text-muted-foreground">
                    {d.platform.replace('_', ' ')}
                  </span>
                  {d.privacy && (
                    <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] capitalize text-muted-foreground">
                      {d.privacy}
                    </span>
                  )}
                </div>
                {d.rtmpUrl && (
                  <p className="font-mono text-xs text-muted-foreground">{d.rtmpUrl}</p>
                )}
                {d.watchUrl && (
                  <a
                    href={d.watchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1 inline-block text-xs text-primary hover:underline"
                  >
                    Watch on {d.platform} →
                  </a>
                )}
                {d.error && <p className="mt-1 text-xs text-destructive">{d.error}</p>}
              </div>
              <StatusBadge status={d.status} />
            </div>
          ))}
        </div>
      </section>

      {/* Sessions */}
      {stream.sessions.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Relay Sessions
          </h2>
          <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
            {stream.sessions.map((s) => (
              <div key={s.id} className="flex items-center justify-between p-4 text-sm">
                <div>
                  <p className="font-mono text-xs">{s.workerId}</p>
                  <p className="text-xs text-muted-foreground">
                    Started {new Date(s.startedAt).toLocaleString()}
                    {s.endedAt ? ` · Ended ${new Date(s.endedAt).toLocaleString()}` : ''}
                  </p>
                </div>
                <span className="text-xs text-muted-foreground">
                  {s.endReason ?? 'running'}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
