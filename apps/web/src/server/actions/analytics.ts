'use server';

import { and, desc, eq, gte, inArray, sql } from 'drizzle-orm';
import {
  destinations,
  getDb,
  hostedVideos,
  streamDestinations,
  streams,
  viewEvents,
} from '@castwave/db';
import { forWorkspace } from '@/server/db';

export interface AnalyticsSummaryDTO {
  rangeDays: 7 | 30 | 90;
  platformFilter: string;
  totalBroadcasts: number;
  liveOrEndedBroadcasts: number;
  failedBroadcasts: number;
  totalWatchSeconds: number;
  uniqueViewers: number;
  totalViews: number;
  avgWatchSeconds: number;
  destinationRuns: number;
  destinationSuccessRate: number | null;
  failedDestinationsCount: number;
  platformBreakdown: Array<{
    platform: string;
    total: number;
    succeeded: number;
    failed: number;
  }>;
  topVideos: Array<{
    id: string;
    title: string;
    views: number;
    watchSeconds: number;
  }>;
  recentStreams: Array<{
    id: string;
    title: string;
    source: string;
    status: string;
    createdAt: string;
    durationSeconds: number | null;
  }>;
  countries: Array<{ country: string; views: number }>;
  devices: Array<{ device: string; views: number }>;
}

export async function getWorkspaceAnalyticsAction(opts?: {
  rangeDays?: 7 | 30 | 90;
  platform?: string;
}): Promise<AnalyticsSummaryDTO> {
  const ctx = await forWorkspace('cohost');
  const db = getDb();
  const rangeDays: 7 | 30 | 90 = opts?.rangeDays ?? 30;
  const platformFilter = opts?.platform || 'all';
  const since = new Date(Date.now() - rangeDays * 86_400_000);

  const [streamRows, destRuns, viewAgg, topVidRows, countryRows, deviceRows] =
    await Promise.all([
      db
        .select({
          id: streams.id,
          title: streams.title,
          source: streams.source,
          status: streams.status,
          startedAt: streams.startedAt,
          endedAt: streams.endedAt,
          createdAt: streams.createdAt,
        })
        .from(streams)
        .where(and(eq(streams.workspaceId, ctx.workspaceId), gte(streams.createdAt, since)))
        .orderBy(desc(streams.createdAt))
        .limit(100),

      db
        .select({
          status: streamDestinations.status,
          platform: destinations.platform,
        })
        .from(streamDestinations)
        .innerJoin(streams, eq(streamDestinations.streamId, streams.id))
        .innerJoin(destinations, eq(streamDestinations.destinationId, destinations.id))
        .where(
          and(
            eq(streams.workspaceId, ctx.workspaceId),
            gte(streams.createdAt, since),
            ...(platformFilter !== 'all' ? [eq(destinations.platform, platformFilter)] : [])
          )
        ),

      db
        .select({
          views: sql<number>`count(*)::int`,
          uniqueViewers: sql<number>`count(distinct ${viewEvents.sessionKey})::int`,
          watchSeconds: sql<number>`coalesce(sum(${viewEvents.secondsWatched}), 0)::int`,
        })
        .from(viewEvents)
        .where(and(eq(viewEvents.workspaceId, ctx.workspaceId), gte(viewEvents.createdAt, since))),

      db
        .select({
          id: hostedVideos.id,
          title: hostedVideos.title,
          views: sql<number>`count(distinct ${viewEvents.sessionKey})::int`,
          watchSeconds: sql<number>`coalesce(sum(${viewEvents.secondsWatched}), 0)::int`,
        })
        .from(hostedVideos)
        .leftJoin(
          viewEvents,
          and(eq(viewEvents.videoId, hostedVideos.id), gte(viewEvents.createdAt, since))
        )
        .where(eq(hostedVideos.workspaceId, ctx.workspaceId))
        .groupBy(hostedVideos.id, hostedVideos.title)
        .orderBy(desc(sql`count(distinct ${viewEvents.sessionKey})`))
        .limit(8),

      db
        .select({
          country: viewEvents.country,
          views: sql<number>`count(distinct ${viewEvents.sessionKey})::int`,
        })
        .from(viewEvents)
        .where(
          and(
            eq(viewEvents.workspaceId, ctx.workspaceId),
            gte(viewEvents.createdAt, since),
            sql`${viewEvents.country} is not null`
          )
        )
        .groupBy(viewEvents.country)
        .orderBy(desc(sql`count(distinct ${viewEvents.sessionKey})`))
        .limit(6),

      db
        .select({
          device: viewEvents.device,
          views: sql<number>`count(distinct ${viewEvents.sessionKey})::int`,
        })
        .from(viewEvents)
        .where(
          and(
            eq(viewEvents.workspaceId, ctx.workspaceId),
            gte(viewEvents.createdAt, since),
            sql`${viewEvents.device} is not null`
          )
        )
        .groupBy(viewEvents.device)
        .orderBy(desc(sql`count(distinct ${viewEvents.sessionKey})`))
        .limit(6),
    ]);

  const platformMap = new Map<string, { total: number; succeeded: number; failed: number }>();
  let failedDestinationsCount = 0;
  let succeededCount = 0;

  for (const row of destRuns) {
    const entry = platformMap.get(row.platform) ?? { total: 0, succeeded: 0, failed: 0 };
    entry.total += 1;
    if (row.status === 'failed') {
      entry.failed += 1;
      failedDestinationsCount += 1;
    } else if (row.status === 'live' || row.status === 'ended') {
      entry.succeeded += 1;
      succeededCount += 1;
    }
    platformMap.set(row.platform, entry);
  }

  const totalViews = Number(viewAgg[0]?.views ?? 0);
  const uniqueViewers = Number(viewAgg[0]?.uniqueViewers ?? 0);
  const totalWatchSeconds = Number(viewAgg[0]?.watchSeconds ?? 0);
  const avgWatchSeconds = uniqueViewers > 0 ? Math.round(totalWatchSeconds / uniqueViewers) : 0;
  const destinationRuns = destRuns.length;
  const destinationSuccessRate =
    destinationRuns > 0 ? Math.round((succeededCount / destinationRuns) * 100) : null;

  return {
    rangeDays,
    platformFilter,
    totalBroadcasts: streamRows.length,
    liveOrEndedBroadcasts: streamRows.filter((s) =>
      ['live', 'ended'].includes(s.status)
    ).length,
    failedBroadcasts: streamRows.filter((s) => s.status === 'failed').length,
    totalWatchSeconds,
    uniqueViewers,
    totalViews,
    avgWatchSeconds,
    destinationRuns,
    destinationSuccessRate,
    failedDestinationsCount,
    platformBreakdown: Array.from(platformMap.entries()).map(([platform, counts]) => ({
      platform,
      ...counts,
    })),
    topVideos: topVidRows.map((v) => ({
      id: v.id,
      title: v.title,
      views: Number(v.views),
      watchSeconds: Number(v.watchSeconds),
    })),
    recentStreams: streamRows.slice(0, 10).map((s) => ({
      id: s.id,
      title: s.title,
      source: s.source,
      status: s.status,
      createdAt: s.createdAt.toISOString(),
      durationSeconds:
        s.startedAt && s.endedAt
          ? Math.max(0, Math.round((s.endedAt.getTime() - s.startedAt.getTime()) / 1000))
          : null,
    })),
    countries: countryRows
      .filter((c) => c.country)
      .map((c) => ({ country: c.country!, views: Number(c.views) })),
    devices: deviceRows
      .filter((d) => d.device)
      .map((d) => ({ device: d.device!, views: Number(d.views) })),
  };
}
