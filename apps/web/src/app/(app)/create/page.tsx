import type { Metadata } from 'next';
import Link from 'next/link';
import { eq, sql } from 'drizzle-orm';
import { destinations, mediaItems } from '@castwave/db';
import { ArrowRight, CalendarClock, Film, KeyRound, Radio, Video } from 'lucide-react';
import { forWorkspace, getDb } from '@/server/db';
import { SectionHeader } from '@/components/ui/emerald';

export const metadata: Metadata = {
  title: 'Create Stream',
};

export default async function CreateStreamHubPage() {
  const ctx = await forWorkspace('cohost');
  const db = getDb();

  const [[destCount], [mediaCount]] = await Promise.all([
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(destinations)
      .where(eq(destinations.workspaceId, ctx.workspaceId)),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(mediaItems)
      .where(eq(mediaItems.workspaceId, ctx.workspaceId)),
  ]);

  const cards = [
    {
      title: 'Instant Studio',
      subtitle: 'Go live right from your browser',
      desc: 'Invite remote guests, switch scenes, share your screen, and multistream with zero downloads.',
      href: '/studio',
      cta: 'Open Instant Studio',
      icon: Video,
      badge: `Up to ${ctx.plan.studioGuests} guests`,
    },
    {
      title: 'External Encoder (OBS / RTMP)',
      subtitle: 'Stream from OBS, Streamlabs, vMix, or Wirecast',
      desc: 'Copy your RTMP, RTMPS, SRT, or WHIP ingest credentials and relay one feed to all platforms.',
      href: '/stream-keys',
      cta: 'View Ingest Keys',
      icon: KeyRound,
      badge: `${ctx.plan.allowedIngest.join(', ').toUpperCase()}`,
    },
    {
      title: 'Pre-recorded Video',
      subtitle: 'Upload & broadcast MP4, MOV, or WebM',
      desc: 'Upload a video or pick from your library, select destinations, and broadcast with zero buffering.',
      href: '/streams/new',
      cta: 'Upload or Select Video',
      icon: Film,
      badge: `${mediaCount?.count ?? 0} videos in library`,
    },
    {
      title: 'Schedule a Stream',
      subtitle: 'Automate upcoming broadcasts',
      desc: 'Pick a future date, time, and timezone — Castwave automatically starts and stops your relay.',
      href: '/streams/new',
      cta: 'Schedule Broadcast',
      icon: CalendarClock,
      badge: 'Timezone-aware',
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="heading-display text-2xl sm:text-3xl">Create Stream</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Step 1: Choose how you want to broadcast across your connected destinations.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <span className="emerald-pill inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs">
            <Radio className="h-3.5 w-3.5 text-copper-300" />
            <span>{destCount?.count ?? 0} connected destinations</span>
          </span>
          <span className="emerald-pill px-3.5 py-1.5 text-xs">
            {ctx.plan.maxHeight}p · {ctx.plan.name}
          </span>
        </div>
      </div>

      <section className="space-y-4">
        <SectionHeader label="Choose Streaming Method" />
        <div className="grid gap-4 md:grid-cols-2">
          {cards.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.title}
                href={card.href}
                className="emerald-tile group flex flex-col justify-between p-6 transition hover:ring-1 hover:ring-copper-300/60"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-bg-deep text-copper-300">
                      <Icon className="h-5 w-5" strokeWidth={1.5} />
                    </span>
                    <span className="emerald-pill px-2.5 py-0.5 text-[11px]">{card.badge}</span>
                  </div>
                  <div>
                    <h2 className="text-lg font-medium text-foreground">{card.title}</h2>
                    <p className="text-xs font-medium text-copper-300">{card.subtitle}</p>
                  </div>
                  <p className="text-sm text-muted-foreground">{card.desc}</p>
                </div>
                <div className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-copper-200 group-hover:text-copper-100">
                  <span>{card.cta}</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
