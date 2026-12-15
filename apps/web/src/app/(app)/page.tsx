import Link from 'next/link';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { destinations, mediaItems, streams, studioRooms, usagePeriods } from '@castwave/db';
import { ArrowRight, CheckCircle2, Circle, Film, KeyRound, Video } from 'lucide-react';
import { forWorkspace, getDb } from '@/server/db';
import { CopyInstantLinkButton } from '@/components/copy-instant-link';
import { CopperMeterBar, SectionHeader } from '@/components/ui/emerald';
import { StatusBadge } from '@/components/status-badge';

function formatBytes(bytes: number): string {
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(0)} KB`;
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
  if (bytes < 1024 ** 4) return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
  return `${(bytes / 1024 ** 4).toFixed(2)} TB`;
}

export default async function HomePage() {
  const ctx = await forWorkspace('cohost');
  const db = getDb();

  const now = new Date();
  const monthStart = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}-01`;

  const [[instantRoom], upcomingStreams, [usage], [destStats], [mediaStats], [streamStats]] =
    await Promise.all([
      db
        .select({ slug: studioRooms.slug })
        .from(studioRooms)
        .where(and(eq(studioRooms.workspaceId, ctx.workspaceId), eq(studioRooms.isInstant, true)))
        .limit(1),
      db
        .select({
          id: streams.id,
          title: streams.title,
          status: streams.status,
          scheduledAt: streams.scheduledAt,
          quality: streams.quality,
        })
        .from(streams)
        .where(
          and(
            eq(streams.workspaceId, ctx.workspaceId),
            inArray(streams.status, ['scheduled', 'starting', 'live'])
          )
        )
        .orderBy(desc(streams.scheduledAt))
        .limit(4),
      db
        .select({ egressBytes: usagePeriods.egressBytes })
        .from(usagePeriods)
        .where(
          and(eq(usagePeriods.workspaceId, ctx.workspaceId), eq(usagePeriods.periodStart, monthStart))
        )
        .limit(1),
      db
        .select({ id: destinations.id })
        .from(destinations)
        .where(eq(destinations.workspaceId, ctx.workspaceId))
        .limit(1),
      db
        .select({ id: mediaItems.id })
        .from(mediaItems)
        .where(eq(mediaItems.workspaceId, ctx.workspaceId))
        .limit(1),
      db
        .select({ id: streams.id })
        .from(streams)
        .where(eq(streams.workspaceId, ctx.workspaceId))
        .limit(1),
    ]);

  const checklist = [
    {
      label: 'Connect a social or RTMP destination',
      done: Boolean(destStats),
      href: '/destinations',
      cta: 'Connect',
    },
    {
      label: 'Upload a video or prepare your studio',
      done: Boolean(mediaStats),
      href: '/content',
      cta: 'Upload',
    },
    {
      label: 'Schedule or launch your first broadcast',
      done: Boolean(streamStats),
      href: '/create',
      cta: 'Create Stream',
    },
  ];

  const appUrl = process.env.APP_URL || 'http://localhost:3000';
  const instantSlug = instantRoom?.slug ?? 'instant';
  const instantUrl = `${appUrl}/studio/${instantSlug}`;

  const storagePct = Math.round((ctx.storageUsedBytes / Math.max(1, ctx.plan.storageBytes)) * 100);
  const egressBytes = usage?.egressBytes ?? 0;
  const bandwidthPct = Math.round(
    (egressBytes / Math.max(1, ctx.plan.bandwidthBytesMonth)) * 100
  );

  return (
    <div className="space-y-8">
      <div>
        <h1 className="heading-display text-2xl sm:text-3xl">
          Welcome, {ctx.user.name || ctx.user.email.split('@')[0]}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Choose how you want to broadcast to your connected destinations.
        </p>
      </div>

      {/* Instant Studio — Brushed Copper Metal Card */}
      <section className="metal metal-card p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-bg-deep text-copper-300">
                <Video className="h-4 w-4" strokeWidth={1.5} />
              </span>
              <span className="font-display text-xs font-semibold uppercase tracking-[0.14em] text-ink/75">
                Instant Studio
              </span>
            </div>
            <h2 className="text-xl font-semibold text-ink sm:text-2xl">
              Your Permanent Broadcast Room
            </h2>
            <p className="font-mono text-xs text-ink/80">{instantUrl}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <CopyInstantLinkButton url={instantUrl} />
            <Link
              href="/studio"
              className="rounded-full border border-ink/25 bg-white/25 px-4 py-2 text-xs font-semibold text-ink transition hover:bg-white/40"
            >
              Customize Link
            </Link>
            <Link
              href={`/studio/${instantSlug}`}
              className="emerald-pill inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold"
            >
              <span>Enter Studio</span>
              <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
            </Link>
          </div>
        </div>
      </section>

      {/* Guided First-Stream Checklist */}
      {checklist.some((c) => !c.done) && (
        <section className="space-y-3">
          <SectionHeader label="Quick-Start Checklist" />
          <div className="grid gap-3 md:grid-cols-3">
            {checklist.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                className="emerald-tile flex items-center justify-between gap-3 p-4 transition hover:ring-1 hover:ring-copper-300/50"
              >
                <div className="flex items-center gap-3">
                  {item.done ? (
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
                  ) : (
                    <Circle className="h-5 w-5 shrink-0 text-copper-300/70" />
                  )}
                  <span className="text-xs font-medium text-foreground">{item.label}</span>
                </div>
                {!item.done && (
                  <span className="emerald-pill shrink-0 px-2.5 py-1 text-[11px]">
                    {item.cta}
                  </span>
                )}
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* 3 Source Cards — Emerald Green Tiles */}
      <section className="space-y-4">
        <SectionHeader label="Start a Broadcast" />
        <div className="grid gap-4 md:grid-cols-3">
          <Link href="/streams/new" className="green-tile group flex flex-col justify-between p-6">
            <div>
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-bg-deep text-copper-300">
                <Film className="h-5 w-5" strokeWidth={1.5} />
              </div>
              <h3 className="mt-4 text-base font-medium text-foreground">Pre-recorded Stream</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                Upload a video or pick from your library and schedule it to go live automatically.
              </p>
            </div>
            <div className="mt-6 inline-flex items-center gap-1.5 text-xs font-semibold text-copper-300">
              <span>Schedule video</span>
              <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" strokeWidth={1.5} />
            </div>
          </Link>

          <Link href="/stream-keys" className="green-tile group flex flex-col justify-between p-6">
            <div>
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-bg-deep text-copper-300">
                <KeyRound className="h-5 w-5" strokeWidth={1.5} />
              </div>
              <h3 className="mt-4 text-base font-medium text-foreground">Encoder Streaming</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                Push from OBS Studio, vMix, or hardware encoders using RTMP, RTMPS, SRT, or WHIP.
              </p>
            </div>
            <div className="mt-6 inline-flex items-center gap-1.5 text-xs font-semibold text-copper-300">
              <span>Open stream keys</span>
              <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" strokeWidth={1.5} />
            </div>
          </Link>

          <Link href="/studio" className="green-tile group flex flex-col justify-between p-6">
            <div>
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-bg-deep text-copper-300">
                <Video className="h-5 w-5" strokeWidth={1.5} />
              </div>
              <h3 className="mt-4 text-base font-medium text-foreground">Studio Livestream</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                Host live shows in your browser with guests, screen sharing, and custom overlays.
              </p>
            </div>
            <div className="mt-6 inline-flex items-center gap-1.5 text-xs font-semibold text-copper-300">
              <span>Open studio</span>
              <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" strokeWidth={1.5} />
            </div>
          </Link>
        </div>
      </section>

      {/* Upcoming Streams + Workspace Usage */}
      <div className="grid gap-6 lg:grid-cols-3">
        <section className="space-y-3 lg:col-span-2">
          <SectionHeader label="Upcoming Streams" href="/streams" actionLabel="View all" />
          <div className="green-tile divide-y divide-border overflow-hidden">
            {upcomingStreams.length === 0 ? (
              <div className="p-6 text-center text-xs text-muted-foreground">
                No upcoming broadcasts scheduled yet.
              </div>
            ) : (
              upcomingStreams.map((s) => (
                <Link
                  key={s.id}
                  href={`/streams/${s.id}`}
                  className="flex items-center justify-between gap-3 px-5 py-3.5 transition hover:bg-muted/60"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{s.title}</p>
                    <p className="font-mono text-[11px] text-muted-foreground">
                      {s.scheduledAt ? new Date(s.scheduledAt).toLocaleString() : 'Live'} ·{' '}
                      {s.quality}p
                    </p>
                  </div>
                  <StatusBadge status={s.status} />
                </Link>
              ))
            )}
          </div>
        </section>

        <section className="space-y-3">
          <SectionHeader label="Workspace Usage" href="/billing" actionLabel="Plans" />
          <div className="green-tile space-y-4 p-5">
            <CopperMeterBar
              label="Storage"
              valueLabel={`${formatBytes(ctx.storageUsedBytes)} / ${formatBytes(
                ctx.plan.storageBytes
              )}`}
              percent={storagePct}
            />
            <CopperMeterBar
              label="Monthly Bandwidth"
              valueLabel={`${formatBytes(egressBytes)} / ${formatBytes(
                ctx.plan.bandwidthBytesMonth
              )}`}
              percent={bandwidthPct}
            />
          </div>
        </section>
      </div>
    </div>
  );
}
