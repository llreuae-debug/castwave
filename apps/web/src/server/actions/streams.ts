'use server';

import crypto from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { and, count, desc, eq, inArray } from 'drizzle-orm';
import {
  destinations,
  mediaItems,
  playlistItems,
  streamDestinations,
  streamRecurrences,
  streams,
  streamSessions,
} from '@castwave/db';
import {
  assertDestinationsPerStream,
  assertFeatureEnabled,
  assertScheduleAllowed,
  createPrerecordedStreamSchema,
  generateRecurringDates,
  PlanLimitError,
} from '@castwave/shared';
import { forWorkspace, getDb, withWorkspaceLock } from '@/server/db';
import type { ActionResult } from './auth';

export interface StreamSummaryDTO {
  id: string;
  source: string;
  title: string;
  status: string;
  scheduledAt: string | null;
  startedAt: string | null;
  endedAt: string | null;
  timezone: string;
  quality: number;
  failureReason: string | null;
  destinations: Array<{
    id: string;
    displayName: string;
    platform: string;
    status: string;
  }>;
}

export async function createAndSchedulePrerecordedStreamAction(input: {
  title: string;
  description?: string;
  mediaId: string;
  destinationIds: string[];
  scheduleMode: 'now' | 'later';
  scheduledAt?: string;
  timezone: string;
  quality?: 720 | 1080;
  privacy?: 'public' | 'unlisted' | 'private';
  deleteVodAfter?: boolean;
  loop?: boolean;
  repeat?: {
    everyN: number;
    unit: 'day' | 'week';
    occurrences: number;
  };
}): Promise<ActionResult<{ streamId: string }>> {
  const ctx = await forWorkspace('cohost');
  const parsed = createPrerecordedStreamSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid stream settings' };
  }

  try {
    assertDestinationsPerStream(ctx.plan, parsed.data.destinationIds.length);
    if (parsed.data.loop) {
      assertFeatureEnabled(ctx.plan, 'loop', 'basic', 'Video looping');
    }
    if (parsed.data.repeat) {
      assertFeatureEnabled(ctx.plan, 'repeat', 'standard', 'Recurring streams');
    }

    const scheduledAt =
      parsed.data.scheduleMode === 'now'
        ? new Date(Date.now() + 2000)
        : parsed.data.scheduledAt
          ? new Date(parsed.data.scheduledAt)
          : null;

    if (!scheduledAt || Number.isNaN(scheduledAt.getTime())) {
      return { ok: false, error: 'Please select a valid date and time' };
    }

    const streamId = await withWorkspaceLock(ctx.workspaceId, async (tx) => {
      const [media] = await tx
        .select()
        .from(mediaItems)
        .where(
          and(
            eq(mediaItems.id, parsed.data.mediaId),
            eq(mediaItems.workspaceId, ctx.workspaceId)
          )
        )
        .limit(1);

      if (!media) {
        throw new Error('Selected video was not found in your workspace');
      }

      if (media.status === 'failed') {
        throw new Error(media.error || 'Selected video failed processing');
      }

      const destRows = await tx
        .select()
        .from(destinations)
        .where(
          and(
            eq(destinations.workspaceId, ctx.workspaceId),
            inArray(destinations.id, parsed.data.destinationIds),
            eq(destinations.status, 'connected')
          )
        );

      if (destRows.length !== parsed.data.destinationIds.length) {
        throw new Error('One or more selected destinations are unavailable');
      }

      const [scheduledCountRow] = await tx
        .select({ value: count() })
        .from(streams)
        .where(
          and(
            eq(streams.workspaceId, ctx.workspaceId),
            inArray(streams.status, ['scheduled', 'starting', 'live'])
          )
        );

      const durationSeconds = media.durationSeconds ? Number(media.durationSeconds) : null;
      assertScheduleAllowed(ctx.plan, {
        activeScheduledCount: Number(scheduledCountRow?.value ?? 0),
        scheduledAt,
        durationSeconds,
      });

      const effectiveQuality = Math.min(parsed.data.quality, ctx.plan.maxHeight) as 720 | 1080;

      const scheduleDates = parsed.data.repeat
        ? generateRecurringDates(
            scheduledAt,
            parsed.data.repeat.everyN,
            parsed.data.repeat.unit,
            parsed.data.repeat.occurrences
          )
        : [scheduledAt];

      const seriesId = parsed.data.repeat ? crypto.randomUUID() : null;

      if (parsed.data.repeat && seriesId) {
        await tx.insert(streamRecurrences).values({
          seriesId,
          workspaceId: ctx.workspaceId,
          everyN: parsed.data.repeat.everyN,
          unit: parsed.data.repeat.unit,
          occurrences: parsed.data.repeat.occurrences,
          firstAt: scheduledAt,
          timezone: parsed.data.timezone,
        });
      }

      let firstStreamId = '';
      for (let i = 0; i < scheduleDates.length; i++) {
        const occAt = scheduleDates[i]!;
        const [created] = await tx
          .insert(streams)
          .values({
            workspaceId: ctx.workspaceId,
            createdBy: ctx.user.id,
            source: 'prerecorded',
            title: parsed.data.title,
            description: parsed.data.description || null,
            status: 'scheduled',
            scheduledAt: occAt,
            timezone: parsed.data.timezone,
            quality: effectiveQuality,
            loop: parsed.data.loop,
            seriesId,
            occurrence: seriesId ? i + 1 : null,
            options: {
              delete_vod_after: parsed.data.deleteVodAfter,
            },
          })
          .returning();

        const id = created!.id;
        if (i === 0) firstStreamId = id;

        await tx
          .update(streams)
          .set({ ingestPath: `s/${id}` })
          .where(eq(streams.id, id));

        await tx.insert(playlistItems).values({
          streamId: id,
          mediaId: media.id,
          position: 0,
        });

        await tx.insert(streamDestinations).values(
          destRows.map((d) => ({
            streamId: id,
            destinationId: d.id,
            privacy: parsed.data.privacy,
            status: 'pending',
          }))
        );
      }

      return firstStreamId;
    });

    revalidatePath('/streams');
    return { ok: true, data: { streamId } };
  } catch (err) {
    if (err instanceof PlanLimitError) {
      return {
        ok: false,
        error: err.message,
        code: err.code,
        requiredPlan: err.requiredPlan,
      };
    }
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to schedule stream' };
  }
}

export async function listStreamsAction(tab: 'upcoming' | 'past' = 'upcoming'): Promise<StreamSummaryDTO[]> {
  const ctx = await forWorkspace('cohost');
  const db = getDb();

  const statuses =
    tab === 'upcoming'
      ? ['draft', 'scheduled', 'starting', 'live', 'ending']
      : ['ended', 'failed', 'cancelled'];

  const rows = await db
    .select()
    .from(streams)
    .where(and(eq(streams.workspaceId, ctx.workspaceId), inArray(streams.status, statuses)))
    .orderBy(tab === 'upcoming' ? desc(streams.scheduledAt) : desc(streams.createdAt))
    .limit(50);

  if (rows.length === 0) return [];

  const streamIds = rows.map((r) => r.id);
  const sdRows = await db
    .select({
      streamId: streamDestinations.streamId,
      id: streamDestinations.id,
      status: streamDestinations.status,
      displayName: destinations.displayName,
      platform: destinations.platform,
    })
    .from(streamDestinations)
    .leftJoin(destinations, eq(streamDestinations.destinationId, destinations.id))
    .where(inArray(streamDestinations.streamId, streamIds));

  const byStream = new Map<string, StreamSummaryDTO['destinations']>();
  for (const sd of sdRows) {
    const list = byStream.get(sd.streamId) ?? [];
    list.push({
      id: sd.id,
      displayName: sd.displayName ?? 'Removed destination',
      platform: sd.platform ?? 'custom_rtmp',
      status: sd.status,
    });
    byStream.set(sd.streamId, list);
  }

  return rows.map((r) => ({
    id: r.id,
    source: r.source,
    title: r.title,
    status: r.status,
    scheduledAt: r.scheduledAt ? r.scheduledAt.toISOString() : null,
    startedAt: r.startedAt ? r.startedAt.toISOString() : null,
    endedAt: r.endedAt ? r.endedAt.toISOString() : null,
    timezone: r.timezone,
    quality: r.quality,
    failureReason: r.failureReason,
    destinations: byStream.get(r.id) ?? [],
  }));
}

export async function getStreamAction(streamId: string) {
  const ctx = await forWorkspace('cohost');
  const db = getDb();

  const [stream] = await db
    .select()
    .from(streams)
    .where(and(eq(streams.id, streamId), eq(streams.workspaceId, ctx.workspaceId)))
    .limit(1);

  if (!stream) return null;

  const dests = await db
    .select({
      id: streamDestinations.id,
      status: streamDestinations.status,
      error: streamDestinations.error,
      watchUrl: streamDestinations.watchUrl,
      privacy: streamDestinations.privacy,
      displayName: destinations.displayName,
      platform: destinations.platform,
      rtmpUrl: destinations.rtmpUrl,
    })
    .from(streamDestinations)
    .leftJoin(destinations, eq(streamDestinations.destinationId, destinations.id))
    .where(eq(streamDestinations.streamId, stream.id));

  const sessions = await db
    .select()
    .from(streamSessions)
    .where(eq(streamSessions.streamId, stream.id))
    .orderBy(desc(streamSessions.startedAt));

  return {
    id: stream.id,
    workspaceId: stream.workspaceId,
    source: stream.source,
    title: stream.title,
    description: stream.description,
    status: stream.status,
    scheduledAt: stream.scheduledAt ? stream.scheduledAt.toISOString() : null,
    startedAt: stream.startedAt ? stream.startedAt.toISOString() : null,
    endedAt: stream.endedAt ? stream.endedAt.toISOString() : null,
    timezone: stream.timezone,
    quality: stream.quality,
    failureReason: stream.failureReason,
    destinations: dests.map((d) => ({
      id: d.id,
      status: d.status,
      error: d.error,
      watchUrl: d.watchUrl,
      privacy: d.privacy,
      displayName: d.displayName ?? 'Removed destination',
      platform: d.platform ?? 'custom_rtmp',
      rtmpUrl: d.rtmpUrl,
    })),
    sessions: sessions.map((s) => ({
      id: s.id,
      workerId: s.workerId,
      startedAt: s.startedAt.toISOString(),
      endedAt: s.endedAt ? s.endedAt.toISOString() : null,
      egressBytes: s.egressBytes,
      endReason: s.endReason,
    })),
  };
}

export async function cancelStreamAction(
  streamId: string,
  scope: 'one' | 'series' = 'one'
): Promise<ActionResult> {
  const ctx = await forWorkspace('cohost');
  const db = getDb();

  if (scope === 'series') {
    const [target] = await db
      .select({ seriesId: streams.seriesId })
      .from(streams)
      .where(and(eq(streams.id, streamId), eq(streams.workspaceId, ctx.workspaceId)))
      .limit(1);

    if (target?.seriesId) {
      await db
        .update(streams)
        .set({ status: 'cancelled' })
        .where(
          and(
            eq(streams.seriesId, target.seriesId),
            eq(streams.workspaceId, ctx.workspaceId),
            inArray(streams.status, ['draft', 'scheduled'])
          )
        );
      revalidatePath('/streams');
      revalidatePath(`/streams/${streamId}`);
      return { ok: true };
    }
  }

  const [updated] = await db
    .update(streams)
    .set({ status: 'cancelled' })
    .where(
      and(
        eq(streams.id, streamId),
        eq(streams.workspaceId, ctx.workspaceId),
        inArray(streams.status, ['draft', 'scheduled'])
      )
    )
    .returning();

  if (!updated) {
    return { ok: false, error: 'Only draft or scheduled streams can be cancelled' };
  }

  revalidatePath('/streams');
  revalidatePath(`/streams/${streamId}`);
  return { ok: true };
}

export async function deleteStreamAction(streamId: string): Promise<ActionResult> {
  const ctx = await forWorkspace('admin');
  const db = getDb();

  await db
    .delete(streams)
    .where(and(eq(streams.id, streamId), eq(streams.workspaceId, ctx.workspaceId)));

  revalidatePath('/streams');
  return { ok: true };
}
