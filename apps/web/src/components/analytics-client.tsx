'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { BarChart3, Download, Globe, Monitor, Radio, Tv, Users } from 'lucide-react';
import {
  getWorkspaceAnalyticsAction,
  type AnalyticsSummaryDTO,
} from '@/server/actions/analytics';
import { StatusBadge } from './status-badge';

export function AnalyticsClient({ initial }: { initial: AnalyticsSummaryDTO }) {
  const [data, setData] = useState(initial);
  const [isPending, startTransition] = useTransition();

  const reload = (rangeDays: 7 | 30 | 90, platform: string) => {
    startTransition(async () => {
      const next = await getWorkspaceAnalyticsAction({ rangeDays, platform });
      setData(next);
    });
  };

  const exportCsv = () => {
    const rows = [
      ['Metric', 'Value'],
      ['Period (days)', String(data.rangeDays)],
      ['Platform Filter', data.platformFilter],
      ['Total Broadcasts', String(data.totalBroadcasts)],
      ['Unique Viewers', String(data.uniqueViewers)],
      ['Total Watch Seconds', String(data.totalWatchSeconds)],
      ['Avg Watch Seconds', String(data.avgWatchSeconds)],
      [
        'Destination Success Rate',
        data.destinationSuccessRate !== null ? `${data.destinationSuccessRate}%` : 'N/A',
      ],
      ['Failed Destinations', String(data.failedDestinationsCount)],
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `castwave-analytics-${data.rangeDays}d.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="heading-display text-2xl sm:text-3xl">Analytics &amp; Reporting</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Live broadcast, destination reliability, and viewer watch-time metrics recorded from PostgreSQL.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={data.rangeDays}
            disabled={isPending}
            onChange={(e) =>
              reload(Number(e.target.value) as 7 | 30 | 90, data.platformFilter)
            }
            aria-label="Date range"
            className="rounded-full border border-border bg-card px-3.5 py-2 text-xs text-foreground"
          >
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
          </select>

          <select
            value={data.platformFilter}
            disabled={isPending}
            onChange={(e) => reload(data.rangeDays, e.target.value)}
            aria-label="Platform filter"
            className="rounded-full border border-border bg-card px-3.5 py-2 text-xs text-foreground"
          >
            <option value="all">All Platforms</option>
            <option value="youtube">YouTube</option>
            <option value="facebook">Facebook</option>
            <option value="twitch">Twitch</option>
            <option value="custom_rtmp">Custom RTMP</option>
          </select>

          <button
            type="button"
            onClick={exportCsv}
            className="emerald-pill inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="emerald-tile p-5">
          <div className="flex items-center justify-between text-xs text-copper-300">
            <span className="uppercase tracking-wider">Total Broadcasts</span>
            <Tv className="h-4 w-4" />
          </div>
          <p className="mt-2 text-3xl font-light text-foreground">{data.totalBroadcasts}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {data.liveOrEndedBroadcasts} completed/live · {data.failedBroadcasts} failed
          </p>
        </div>

        <div className="emerald-tile p-5">
          <div className="flex items-center justify-between text-xs text-copper-300">
            <span className="uppercase tracking-wider">Unique Viewers</span>
            <Users className="h-4 w-4" />
          </div>
          <p className="mt-2 text-3xl font-light text-foreground">{data.uniqueViewers}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {data.totalViews} recorded playback events
          </p>
        </div>

        <div className="emerald-tile p-5">
          <div className="flex items-center justify-between text-xs text-copper-300">
            <span className="uppercase tracking-wider">Watch Time</span>
            <BarChart3 className="h-4 w-4" />
          </div>
          <p className="mt-2 text-3xl font-light text-foreground">
            {Math.round(data.totalWatchSeconds / 60)}m
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Avg {data.avgWatchSeconds}s per viewer
          </p>
        </div>

        <div className="emerald-tile p-5">
          <div className="flex items-center justify-between text-xs text-copper-300">
            <span className="uppercase tracking-wider">Relay Success Rate</span>
            <Radio className="h-4 w-4" />
          </div>
          <p className="mt-2 text-3xl font-light text-foreground">
            {data.destinationSuccessRate !== null ? `${data.destinationSuccessRate}%` : '—'}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {data.destinationRuns} destination deliveries ({data.failedDestinationsCount} failed)
          </p>
        </div>
      </div>

      {/* Platform Breakdown & Devices/Countries */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="emerald-tile space-y-4 p-5 lg:col-span-6">
          <h2 className="heading-display text-sm">Platform Reliability</h2>
          {data.platformBreakdown.length === 0 ? (
            <p className="py-6 text-xs text-muted-foreground">
              No destination deliveries recorded in the last {data.rangeDays} days.
            </p>
          ) : (
            <div className="space-y-2.5">
              {data.platformBreakdown.map((p) => (
                <div
                  key={p.platform}
                  className="flex items-center justify-between rounded-xl border border-border bg-bg-deep/60 px-4 py-2.5 text-xs"
                >
                  <span className="font-semibold uppercase tracking-wider text-foreground">
                    {p.platform}
                  </span>
                  <div className="flex items-center gap-3 text-muted-foreground">
                    <span className="text-emerald-400">{p.succeeded} ok</span>
                    <span className="text-red-400">{p.failed} failed</span>
                    <span>{p.total} total</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:col-span-6">
          <div className="emerald-tile space-y-3 p-5">
            <div className="flex items-center gap-2 text-xs font-medium text-copper-300">
              <Globe className="h-4 w-4" />
              <span className="uppercase tracking-wider">Top Countries</span>
            </div>
            {data.countries.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No geo view events recorded yet.
              </p>
            ) : (
              <div className="space-y-2">
                {data.countries.map((c) => (
                  <div key={c.country} className="flex justify-between text-xs">
                    <span>{c.country}</span>
                    <span className="text-copper-200">{c.views}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="emerald-tile space-y-3 p-5">
            <div className="flex items-center gap-2 text-xs font-medium text-copper-300">
              <Monitor className="h-4 w-4" />
              <span className="uppercase tracking-wider">Devices</span>
            </div>
            {data.devices.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No device view events recorded yet.
              </p>
            ) : (
              <div className="space-y-2">
                {data.devices.map((d) => (
                  <div key={d.device} className="flex justify-between text-xs capitalize">
                    <span>{d.device}</span>
                    <span className="text-copper-200">{d.views}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Recent Broadcasts & Top Hosted Videos */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="emerald-tile space-y-3 p-5">
          <h2 className="heading-display text-sm">Stream History</h2>
          {data.recentStreams.length === 0 ? (
            <p className="py-6 text-xs text-muted-foreground">
              No broadcasts in this period yet.{' '}
              <Link href="/create" className="text-copper-300 underline">
                Create a stream
              </Link>
              .
            </p>
          ) : (
            <div className="space-y-2">
              {data.recentStreams.map((s) => (
                <Link
                  key={s.id}
                  href={`/streams/${s.id}`}
                  className="flex items-center justify-between rounded-xl border border-border bg-bg-deep/60 px-3.5 py-2.5 text-xs hover:border-copper-300/50"
                >
                  <div>
                    <p className="font-medium text-foreground">{s.title}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {s.source} · {new Date(s.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <StatusBadge status={s.status} />
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="emerald-tile space-y-3 p-5">
          <h2 className="heading-display text-sm">Top Hosted Videos</h2>
          {data.topVideos.length === 0 ? (
            <p className="py-6 text-xs text-muted-foreground">
              No hosted videos published yet.{' '}
              <Link href="/videos" className="text-copper-300 underline">
                Publish a video
              </Link>
              .
            </p>
          ) : (
            <div className="space-y-2">
              {data.topVideos.map((v) => (
                <Link
                  key={v.id}
                  href={`/videos/${v.id}`}
                  className="flex items-center justify-between rounded-xl border border-border bg-bg-deep/60 px-3.5 py-2.5 text-xs hover:border-copper-300/50"
                >
                  <span className="truncate font-medium text-foreground">{v.title}</span>
                  <span className="shrink-0 text-copper-200">
                    {v.views} views · {Math.round(v.watchSeconds / 60)}m
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
