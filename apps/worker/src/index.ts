import os from 'node:os';
import path from 'node:path';
import type { ChildProcess } from 'node:child_process';
import { config as loadEnv } from 'dotenv';
import PgBoss from 'pg-boss';
import { and, eq, inArray, isNull, sql } from 'drizzle-orm';
import {
  destinations,
  getDb,
  mediaItems,
  notifications,
  plans,
  playlistItems,
  streamDestinations,
  streams,
  streamSessions,
  usagePeriods,
  workspaceAddons,
  workspaces,
} from '@castwave/db';
import {
  decrypt,
  getEffectivePlan,
  type AddonKind,
  type PlanCode,
} from '@castwave/shared';
import { getReadableMediaSource } from './storage.js';
import { buildRelayVideoFilter, buildTeeTarget, probeMedia, spawnFfmpeg } from './ffmpeg.js';
import {
  endStreamPlatformBroadcasts,
  prepareStreamDestinations,
  refreshExpiringTokens,
} from './platforms.js';
import { pollLiveChats } from './chat.js';
import { handleVideoPackage, rollupDailyAnalytics } from './hosting.js';

loadEnv({ path: path.resolve(process.cwd(), '../../.env.local') });
loadEnv();

const WORKER_ID = `${os.hostname()}-${process.pid}`;
const MEDIAMTX_RTMP_URL = process.env.MEDIAMTX_RTMP_URL || 'rtmp://localhost:1935';

const activeRelays = new Map<
  string,
  { proc: ChildProcess; stopReason: 'user' | 'plan_limit' | 'bandwidth_limit' | null }
>();

async function handleMediaProbe(mediaId: string) {
  const db = getDb();
  const [item] = await db
    .select()
    .from(mediaItems)
    .where(eq(mediaItems.id, mediaId))
    .limit(1);

  if (!item || !item.storageKey || item.status === 'ready') return;

  try {
    const source = await getReadableMediaSource(item.storageKey);
    const info = await probeMedia(source);
    await db
      .update(mediaItems)
      .set({
        durationSeconds:
          info.durationSeconds !== null ? info.durationSeconds.toFixed(3) : null,
        width: info.width,
        height: info.height,
        status: 'ready',
        error: null,
      })
      .where(eq(mediaItems.id, item.id));
    console.log(`[media.probe] Ready ${item.id} (${info.durationSeconds}s)`);
  } catch (err) {
    await db
      .update(mediaItems)
      .set({
        status: 'failed',
        error: err instanceof Error ? err.message : 'ffprobe failed',
      })
      .where(eq(mediaItems.id, item.id));
    console.error(`[media.probe] Failed ${item.id}:`, err);
  }
}

async function sweepProcessingMedia(boss: PgBoss) {
  const db = getDb();
  const pending = await db
    .select({ id: mediaItems.id })
    .from(mediaItems)
    .where(eq(mediaItems.status, 'processing'))
    .limit(20);

  for (const item of pending) {
    await boss.send('media.probe', { mediaId: item.id }, { singletonKey: `probe-${item.id}` });
  }
}

async function schedulerTick(boss: PgBoss) {
  const db = getDb();
  const due = await db.execute<{
    id: string;
    scheduled_at: Date;
  }>(sql`
    update streams
    set status = 'starting', updated_at = now()
    where id in (
      select id from streams
      where status = 'scheduled'
        and source = 'prerecorded'
        and scheduled_at <= now() + interval '90 seconds'
      order by scheduled_at asc
      limit 10
      for update skip locked
    )
    returning id, scheduled_at
  `);

  for (const row of due) {
    // T-90s prepare job (YouTube liveBroadcast+liveStream+bind, Facebook live_videos, Twitch key)
    await boss.send(
      'stream.prepare',
      { streamId: row.id },
      { singletonKey: `prepare-${row.id}` }
    );

    const startAfter =
      new Date(row.scheduled_at) > new Date() ? new Date(row.scheduled_at) : undefined;
    await boss.send(
      'stream.start',
      { streamId: row.id },
      {
        singletonKey: `start-${row.id}`,
        ...(startAfter ? { startAfter } : {}),
      }
    );
    console.log(`[scheduler.tick] Claimed pre-recorded stream ${row.id}`);
  }
}

async function sweepStartingEncoderStreams(boss: PgBoss) {
  const db = getDb();
  const starting = await db
    .select({
      id: streams.id,
      workspaceId: streams.workspaceId,
      ingestPath: streams.ingestPath,
      quality: streams.quality,
    })
    .from(streams)
    .where(and(eq(streams.source, 'encoder'), eq(streams.status, 'starting')))
    .limit(10);

  for (const s of starting) {
    if (!s.ingestPath) continue;

    // Claim idempotently via one_open_session unique index
    try {
      await db.insert(streamSessions).values({
        streamId: s.id,
        workerId: WORKER_ID,
      });
    } catch {
      continue;
    }

    const [ws] = await db
      .select({ planCode: workspaces.planCode })
      .from(workspaces)
      .where(eq(workspaces.id, s.workspaceId))
      .limit(1);

    const [plan] = ws
      ? await db.select({ maxHeight: plans.maxHeight }).from(plans).where(eq(plans.code, ws.planCode)).limit(1)
      : [];

    const maxHeight = Math.min(s.quality, plan?.maxHeight ?? 720);
    const ingestUrl = `${MEDIAMTX_RTMP_URL}/${s.ingestPath}`;

    await boss.send(
      'relay.run',
      { streamId: s.id, ingestUrl, maxHeight, isEncoder: true },
      { singletonKey: `relay-${s.id}` }
    );
    console.log(`[encoder.sweep] Started relay for encoder stream ${s.id}`);
  }
}

async function monitorActiveRelays() {
  const db = getDb();

  // Check active relay processes for user stop ('ending') or plan cap (max_end_at)
  const ids = [...activeRelays.keys()];
  if (ids.length > 0) {
    const rows = await db
      .select({
        id: streams.id,
        status: streams.status,
        maxEndAt: streams.maxEndAt,
      })
      .from(streams)
      .where(inArray(streams.id, ids));

    const now = new Date();
    for (const row of rows) {
      const entry = activeRelays.get(row.id);
      if (!entry) continue;

      if (row.status === 'ending' && !entry.stopReason) {
        entry.stopReason = 'user';
        entry.proc.kill('SIGTERM');
        console.log(`[monitor] Stopping relay ${row.id} (user requested)`);
      } else if (row.maxEndAt && row.maxEndAt <= now && !entry.stopReason) {
        entry.stopReason = 'plan_limit';
        entry.proc.kill('SIGTERM');
        console.log(`[monitor] Stopping relay ${row.id} (plan live session cap reached)`);
      }
    }
  }

  // Finalize any orphaned 'ending' encoder streams that have no local relay process
  const orphanedEnding = await db
    .select({ id: streams.id })
    .from(streams)
    .where(and(eq(streams.source, 'encoder'), eq(streams.status, 'ending')))
    .limit(10);

  for (const row of orphanedEnding) {
    if (!activeRelays.has(row.id)) {
      await finishStream(row.id, 'user', null, true);
    }
  }
}

async function handleStreamStart(boss: PgBoss, streamId: string) {
  const db = getDb();
  const [stream] = await db
    .select()
    .from(streams)
    .where(eq(streams.id, streamId))
    .limit(1);

  if (!stream || stream.status === 'cancelled' || stream.status === 'ended') return;

  const [ws] = await db
    .select()
    .from(workspaces)
    .where(eq(workspaces.id, stream.workspaceId))
    .limit(1);

  const [plan] = ws
    ? await db.select().from(plans).where(eq(plans.code, ws.planCode)).limit(1)
    : [];

  const maxHeight = Math.min(stream.quality, plan?.maxHeight ?? 720);

  const [firstItem] = await db
    .select({
      storageKey: mediaItems.storageKey,
    })
    .from(playlistItems)
    .innerJoin(mediaItems, eq(playlistItems.mediaId, mediaItems.id))
    .where(eq(playlistItems.streamId, streamId))
    .limit(1);

  if (!firstItem?.storageKey) {
    await finishStream(streamId, 'error', 'No playable video found in playlist', false);
    return;
  }

  const inputSource = await getReadableMediaSource(firstItem.storageKey);
  const ingestPath = stream.ingestPath || `s/${stream.id}`;
  const ingestUrl = `${MEDIAMTX_RTMP_URL}/${ingestPath}`;

  try {
    await db.insert(streamSessions).values({
      streamId: stream.id,
      workerId: WORKER_ID,
    });
  } catch {
    console.log(`[stream.start] Session already open for ${stream.id}`);
    return;
  }

  await boss.send(
    'relay.run',
    { streamId: stream.id, ingestUrl, maxHeight, isEncoder: false },
    { singletonKey: `relay-${stream.id}` }
  );

  const heartbeat = setInterval(async () => {
    await db
      .update(streamSessions)
      .set({ updatedAt: new Date() })
      .where(and(eq(streamSessions.streamId, stream.id), isNull(streamSessions.endedAt)))
      .catch(() => {});
  }, 10_000);

  try {
    const ingest = spawnFfmpeg([
      ...(stream.loop ? ['-stream_loop', '-1'] : []),
      '-re',
      '-i',
      inputSource,
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      '-pix_fmt',
      'yuv420p',
      '-c:a',
      'aac',
      '-ar',
      '44100',
      '-f',
      'flv',
      ingestUrl,
    ]);

    await ingest.done;
    await finishStream(stream.id, 'source_ended', null, false);
  } catch (err) {
    await finishStream(
      stream.id,
      'error',
      err instanceof Error ? err.message : 'Ingest ffmpeg failed',
      false
    );
  } finally {
    clearInterval(heartbeat);
  }
}

async function handleRelayRun(opts: {
  streamId: string;
  ingestUrl: string;
  maxHeight: number;
  isEncoder?: boolean;
}) {
  const db = getDb();

  // Ensure encoder streams or unprepared streams resolve platform RTMP targets first
  const existingReady = await db
    .select({ id: streamDestinations.id })
    .from(streamDestinations)
    .where(and(eq(streamDestinations.streamId, opts.streamId), eq(streamDestinations.status, 'ready')))
    .limit(1);

  if (existingReady.length === 0) {
    await prepareStreamDestinations(opts.streamId);
  }

  const destRows = await db
    .select({
      sdId: streamDestinations.id,
      status: streamDestinations.status,
      platformStreamUrl: streamDestinations.platformStreamUrl,
      rtmpUrl: destinations.rtmpUrl,
      streamKeyEnc: destinations.streamKeyEnc,
    })
    .from(streamDestinations)
    .innerJoin(destinations, eq(streamDestinations.destinationId, destinations.id))
    .where(eq(streamDestinations.streamId, opts.streamId));

  const targetUrls: string[] = [];
  const liveSdIds: string[] = [];
  for (const d of destRows) {
    if (d.status === 'failed') continue;
    if (d.platformStreamUrl) {
      targetUrls.push(d.platformStreamUrl);
      liveSdIds.push(d.sdId);
    } else if (d.rtmpUrl && d.streamKeyEnc) {
      const key = decrypt(d.streamKeyEnc);
      const base = d.rtmpUrl.endsWith('/') ? d.rtmpUrl.slice(0, -1) : d.rtmpUrl;
      targetUrls.push(`${base}/${key}`);
      liveSdIds.push(d.sdId);
    }
  }

  if (targetUrls.length === 0) {
    await finishStream(opts.streamId, 'error', 'No valid destination URLs', Boolean(opts.isEncoder));
    return;
  }

  if (!opts.isEncoder) {
    await new Promise((r) => setTimeout(r, 1500));
  }

  await db
    .update(streams)
    .set({ status: 'live', startedAt: new Date() })
    .where(eq(streams.id, opts.streamId));

  if (liveSdIds.length > 0) {
    await db
      .update(streamDestinations)
      .set({ status: 'live' })
      .where(inArray(streamDestinations.id, liveSdIds));
  }

  const teeTarget = buildTeeTarget(targetUrls);

  // Load effective plan for Free watermark + monthly bandwidth cap enforcement
  const [streamRow] = await db
    .select({ workspaceId: streams.workspaceId })
    .from(streams)
    .where(eq(streams.id, opts.streamId))
    .limit(1);

  let showWatermark = true;
  let bandwidthCapBytes = 100_000_000_000;
  const workspaceId = streamRow?.workspaceId;

  if (workspaceId) {
    const [ws] = await db
      .select({ planCode: workspaces.planCode })
      .from(workspaces)
      .where(eq(workspaces.id, workspaceId))
      .limit(1);
    const [planRow] = ws
      ? await db.select().from(plans).where(eq(plans.code, ws.planCode)).limit(1)
      : [];
    const addonRows = await db
      .select()
      .from(workspaceAddons)
      .where(eq(workspaceAddons.workspaceId, workspaceId));

    if (planRow) {
      const eff = getEffectivePlan(
        {
          code: planRow.code as PlanCode,
          name: planRow.name,
          priceMonthCents: planRow.priceMonthCents,
          priceYearCents: planRow.priceYearCents,
          maxDestinations: planRow.maxDestinations,
          maxHeight: planRow.maxHeight,
          seats: planRow.seats,
          storageBytes: planRow.storageBytes,
          bandwidthBytesMonth: planRow.bandwidthBytesMonth,
          prerecordedMaxSeconds: planRow.prerecordedMaxSeconds,
          liveSessionMaxSeconds: planRow.liveSessionMaxSeconds,
          streamKeys: planRow.streamKeys,
          studioGuests: planRow.studioGuests,
          scheduledCap: planRow.scheduledCap,
          scheduleAheadDays: planRow.scheduleAheadDays,
          allowedIngest: planRow.allowedIngest,
          features: planRow.features,
        },
        addonRows.map((a) => ({ kind: a.kind as AddonKind, quantity: a.quantity }))
      );
      showWatermark = !eff.features.includes('remove_watermark');
      bandwidthCapBytes = eff.bandwidthBytesMonth;
    }
  }

  const videoFilter = buildRelayVideoFilter({
    maxHeight: opts.maxHeight,
    showWatermark,
  });

  // Meter bytes every 10s (approx 437.5 KB/s for 720p, 750 KB/s for 1080p per destination)
  const bytesPerTick = (opts.maxHeight >= 1080 ? 750_000 : 437_500) * 10 * targetUrls.length;

  const relay = spawnFfmpeg([
    '-i',
    opts.ingestUrl,
    '-vf',
    videoFilter,
    '-c:v',
    'libx264',
    '-preset',
    'veryfast',
    '-c:a',
    'aac',
    '-f',
    'tee',
    '-map',
    '0:v?',
    '-map',
    '0:a?',
    teeTarget,
  ]);

  activeRelays.set(opts.streamId, { proc: relay.process, stopReason: null });

  const heartbeat = setInterval(async () => {
    try {
      await db
        .update(streamSessions)
        .set({
          updatedAt: new Date(),
          egressBytes: sql`${streamSessions.egressBytes} + ${bytesPerTick}`,
        })
        .where(and(eq(streamSessions.streamId, opts.streamId), isNull(streamSessions.endedAt)));

      if (workspaceId) {
        const now = new Date();
        const monthStart = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(
          2,
          '0'
        )}-01`;

        const [period] = await db
          .insert(usagePeriods)
          .values({
            workspaceId,
            periodStart: monthStart,
            egressBytes: bytesPerTick,
            streamSeconds: 10,
          })
          .onConflictDoUpdate({
            target: [usagePeriods.workspaceId, usagePeriods.periodStart],
            set: {
              egressBytes: sql`${usagePeriods.egressBytes} + ${bytesPerTick}`,
              streamSeconds: sql`${usagePeriods.streamSeconds} + 10`,
            },
          })
          .returning({ egressBytes: usagePeriods.egressBytes });

        if (period && period.egressBytes >= bandwidthCapBytes) {
          const entry = activeRelays.get(opts.streamId);
          if (entry && !entry.stopReason) {
            entry.stopReason = 'bandwidth_limit';
            entry.proc.kill('SIGTERM');
            await db.insert(notifications).values({
              workspaceId,
              userId: null,
              kind: 'limit_near',
              data: {
                title: 'Monthly bandwidth cap reached',
                message: 'Your live stream was stopped because your workspace reached its monthly bandwidth cap.',
              },
            });
          }
        }
      }
    } catch {
      // ignore transient metering errors
    }
  }, 10_000);

  try {
    await relay.done;
    const stopReason = activeRelays.get(opts.streamId)?.stopReason;
    if (opts.isEncoder || stopReason) {
      const msg =
        stopReason === 'plan_limit'
          ? 'Reached maximum live session duration for your plan'
          : stopReason === 'bandwidth_limit'
            ? 'Reached monthly bandwidth cap for your plan'
            : null;
      await finishStream(opts.streamId, stopReason ?? 'source_ended', msg, Boolean(opts.isEncoder));
    }
  } catch (err) {
    const stopReason = activeRelays.get(opts.streamId)?.stopReason;
    if (stopReason) {
      const msg =
        stopReason === 'plan_limit'
          ? 'Reached maximum live session duration for your plan'
          : stopReason === 'bandwidth_limit'
            ? 'Reached monthly bandwidth cap for your plan'
            : null;
      await finishStream(opts.streamId, stopReason, msg, Boolean(opts.isEncoder));
    } else if (opts.isEncoder) {
      await finishStream(
        opts.streamId,
        'source_ended',
        err instanceof Error ? err.message : null,
        true
      );
    } else {
      console.error(`[relay.run] Relay ended for ${opts.streamId}:`, err);
    }
  } finally {
    clearInterval(heartbeat);
    activeRelays.delete(opts.streamId);
  }
}

async function finishStream(
  streamId: string,
  endReason: 'user' | 'source_ended' | 'plan_limit' | 'error' | 'bandwidth_limit',
  failureReason: string | null,
  clearIngestPath: boolean
) {
  const db = getDb();
  const now = new Date();
  const finalStatus = endReason === 'error' ? 'failed' : 'ended';

  await endStreamPlatformBroadcasts(streamId);

  await db
    .update(streamSessions)
    .set({ endedAt: now, endReason })
    .where(and(eq(streamSessions.streamId, streamId), isNull(streamSessions.endedAt)));

  await db
    .update(streams)
    .set({
      status: finalStatus,
      endedAt: now,
      failureReason,
      ...(clearIngestPath ? { ingestPath: null } : {}),
    })
    .where(and(eq(streams.id, streamId), inArray(streams.status, ['starting', 'live', 'ending'])));

  await db
    .update(streamDestinations)
    .set({
      status: endReason === 'error' ? 'failed' : 'ended',
      platformStreamUrl: null,
    })
    .where(
      and(
        eq(streamDestinations.streamId, streamId),
        inArray(streamDestinations.status, ['pending', 'preparing', 'ready', 'live'])
      )
    );

  console.log(`[stream.finish] Stream ${streamId} -> ${finalStatus} (${endReason})`);
}

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error('DATABASE_URL is not set');

  const boss = new PgBoss({ connectionString });
  boss.on('error', (err) => console.error('[pg-boss]', err));
  await boss.start();

  await boss.createQueue('media.probe');
  await boss.createQueue('stream.prepare');
  await boss.createQueue('stream.start');
  await boss.createQueue('relay.run');
  await boss.createQueue('tokens.refresh');
  await boss.createQueue('video.package');

  await boss.work<{ mediaId: string }>('media.probe', async (jobs) => {
    for (const job of jobs) {
      await handleMediaProbe(job.data.mediaId);
    }
  });

  await boss.work<{ streamId: string }>('stream.prepare', async (jobs) => {
    for (const job of jobs) {
      await prepareStreamDestinations(job.data.streamId);
    }
  });

  await boss.work<{ streamId: string }>('tokens.refresh', async () => {
    await refreshExpiringTokens();
  });

  await boss.work<{ streamId: string }>('stream.start', async (jobs) => {
    for (const job of jobs) {
      await handleStreamStart(boss, job.data.streamId);
    }
  });

  await boss.work<{
    streamId: string;
    ingestUrl: string;
    maxHeight: number;
    isEncoder?: boolean;
  }>('relay.run', async (jobs) => {
    for (const job of jobs) {
      await handleRelayRun(job.data);
    }
  });

  await boss.work<{ videoId: string }>('video.package', async (jobs) => {
    for (const job of jobs) {
      await handleVideoPackage(job.data.videoId);
    }
  });

  setInterval(() => {
    void schedulerTick(boss).catch((e) => console.error('[scheduler.tick]', e));
    void sweepProcessingMedia(boss).catch((e) => console.error('[sweepProcessingMedia]', e));
    void pollLiveChats().catch((e) => console.error('[chat.poll]', e));
  }, 5000);

  setInterval(() => {
    void sweepStartingEncoderStreams(boss).catch((e) =>
      console.error('[sweepStartingEncoderStreams]', e)
    );
    void monitorActiveRelays().catch((e) => console.error('[monitorActiveRelays]', e));
  }, 2000);

  setInterval(() => {
    void refreshExpiringTokens().catch((e) => console.error('[tokens.refresh]', e));
    void rollupDailyAnalytics().catch((e) => console.error('[analytics.rollup]', e));
  }, 60 * 60_000);

  await schedulerTick(boss);
  await sweepProcessingMedia(boss);
  await sweepStartingEncoderStreams(boss);
  await refreshExpiringTokens().catch(() => {});
  console.log(`Castwave worker (${WORKER_ID}) started.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
