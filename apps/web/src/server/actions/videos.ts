'use server';

import { revalidatePath } from 'next/cache';
import { and, desc, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import {
  getDb,
  hostedVideos,
  mediaItems,
  streams,
  viewEvents,
} from '@castwave/db';
import { forWorkspace } from '@/server/db';
import { hashVideoPassword } from '@/server/video-access';

export interface HostedVideoDTO {
  id: string;
  workspaceId: string;
  mediaId: string | null;
  streamId: string | null;
  title: string;
  description: string | null;
  hlsKey: string | null;
  visibility: 'public' | 'unlisted' | 'private';
  publishAt: string | null;
  hasPassword: boolean;
  emailGate: boolean;
  cta: Array<{ label: string; url: string; show_at_seconds: number }>;
  views: number;
  watchSeconds: number;
  durationSeconds: number | null;
  mediaName: string | null;
  createdAt: string;
}

const ctaItemSchema = z.object({
  label: z.string().trim().min(1).max(80),
  url: z.string().trim().url(),
  show_at_seconds: z.number().int().min(0).default(0),
});

const publishVideoSchema = z.object({
  mediaId: z.string().uuid().optional().nullable(),
  streamId: z.string().uuid().optional().nullable(),
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(4000).optional().nullable(),
  visibility: z.enum(['public', 'unlisted', 'private']).default('public'),
  publishAt: z.string().datetime().optional().nullable(),
  password: z.string().min(4).max(100).optional().nullable(),
  emailGate: z.boolean().default(false),
});

const updateVideoSchema = z.object({
  id: z.string().uuid(),
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(4000).optional().nullable(),
  visibility: z.enum(['public', 'unlisted', 'private']),
  publishAt: z.string().datetime().optional().nullable(),
  password: z.string().min(4).max(100).optional().nullable(),
  clearPassword: z.boolean().optional(),
  emailGate: z.boolean(),
  cta: z.array(ctaItemSchema).max(10).default([]),
});

export async function listHostedVideosAction(): Promise<HostedVideoDTO[]> {
  const ctx = await forWorkspace('cohost');
  const db = getDb();

  const rows = await db
    .select({
      video: hostedVideos,
      mediaName: mediaItems.filename,
      durationSeconds: mediaItems.durationSeconds,
    })
    .from(hostedVideos)
    .leftJoin(mediaItems, eq(hostedVideos.mediaId, mediaItems.id))
    .where(eq(hostedVideos.workspaceId, ctx.workspaceId))
    .orderBy(desc(hostedVideos.createdAt));

  const stats = await db
    .select({
      videoId: viewEvents.videoId,
      views: sql<number>`count(distinct ${viewEvents.sessionKey})::int`,
      watchSeconds: sql<number>`coalesce(sum(${viewEvents.secondsWatched}), 0)::int`,
    })
    .from(viewEvents)
    .where(eq(viewEvents.workspaceId, ctx.workspaceId))
    .groupBy(viewEvents.videoId);

  const statMap = new Map(
    stats
      .filter((s) => s.videoId)
      .map((s) => [s.videoId!, { views: Number(s.views), watchSeconds: Number(s.watchSeconds) }])
  );

  return rows.map(({ video, mediaName, durationSeconds }) => {
    const s = statMap.get(video.id) ?? { views: 0, watchSeconds: 0 };
    return {
      id: video.id,
      workspaceId: video.workspaceId,
      mediaId: video.mediaId,
      streamId: video.streamId,
      title: video.title,
      description: video.description,
      hlsKey: video.hlsKey,
      visibility: video.visibility as HostedVideoDTO['visibility'],
      publishAt: video.publishAt ? video.publishAt.toISOString() : null,
      hasPassword: Boolean(video.passwordHash),
      emailGate: video.emailGate,
      cta: video.cta ?? [],
      views: s.views,
      watchSeconds: s.watchSeconds,
      durationSeconds: durationSeconds ? Number(durationSeconds) : null,
      mediaName: mediaName ?? null,
      createdAt: video.createdAt.toISOString(),
    };
  });
}

export async function getHostedVideoAction(id: string): Promise<HostedVideoDTO | null> {
  const ctx = await forWorkspace('cohost');
  const db = getDb();
  const [row] = await db
    .select({
      video: hostedVideos,
      mediaName: mediaItems.filename,
      durationSeconds: mediaItems.durationSeconds,
    })
    .from(hostedVideos)
    .leftJoin(mediaItems, eq(hostedVideos.mediaId, mediaItems.id))
    .where(and(eq(hostedVideos.id, id), eq(hostedVideos.workspaceId, ctx.workspaceId)))
    .limit(1);

  if (!row) return null;

  const [stat] = await db
    .select({
      views: sql<number>`count(distinct ${viewEvents.sessionKey})::int`,
      watchSeconds: sql<number>`coalesce(sum(${viewEvents.secondsWatched}), 0)::int`,
    })
    .from(viewEvents)
    .where(and(eq(viewEvents.workspaceId, ctx.workspaceId), eq(viewEvents.videoId, id)));

  const { video, mediaName, durationSeconds } = row;
  return {
    id: video.id,
    workspaceId: video.workspaceId,
    mediaId: video.mediaId,
    streamId: video.streamId,
    title: video.title,
    description: video.description,
    hlsKey: video.hlsKey,
    visibility: video.visibility as HostedVideoDTO['visibility'],
    publishAt: video.publishAt ? video.publishAt.toISOString() : null,
    hasPassword: Boolean(video.passwordHash),
    emailGate: video.emailGate,
    cta: video.cta ?? [],
    views: Number(stat?.views ?? 0),
    watchSeconds: Number(stat?.watchSeconds ?? 0),
    durationSeconds: durationSeconds ? Number(durationSeconds) : null,
    mediaName: mediaName ?? null,
    createdAt: video.createdAt.toISOString(),
  };
}

export async function listPublishableMediaAction() {
  const ctx = await forWorkspace('cohost');
  const db = getDb();
  const [media, streamRows] = await Promise.all([
    db
      .select({
        id: mediaItems.id,
        name: mediaItems.filename,
        kind: mediaItems.kind,
        status: mediaItems.status,
        durationSeconds: mediaItems.durationSeconds,
      })
      .from(mediaItems)
      .where(and(eq(mediaItems.workspaceId, ctx.workspaceId), eq(mediaItems.kind, 'video')))
      .orderBy(desc(mediaItems.createdAt))
      .limit(50),
    db
      .select({
        id: streams.id,
        title: streams.title,
        status: streams.status,
      })
      .from(streams)
      .where(eq(streams.workspaceId, ctx.workspaceId))
      .orderBy(desc(streams.createdAt))
      .limit(30),
  ]);

  return {
    media: media.map((m) => ({
      id: m.id,
      name: m.name,
      status: m.status,
      durationSeconds: m.durationSeconds ? Number(m.durationSeconds) : null,
    })),
    streams: streamRows,
  };
}

export async function publishVideoAction(raw: unknown) {
  const ctx = await forWorkspace('admin');
  const input = publishVideoSchema.parse(raw);
  const db = getDb();

  if (input.mediaId) {
    const [m] = await db
      .select({ id: mediaItems.id })
      .from(mediaItems)
      .where(and(eq(mediaItems.id, input.mediaId), eq(mediaItems.workspaceId, ctx.workspaceId)))
      .limit(1);
    if (!m) throw new Error('Media item not found in workspace');
  }

  const [created] = await db
    .insert(hostedVideos)
    .values({
      workspaceId: ctx.workspaceId,
      mediaId: input.mediaId ?? null,
      streamId: input.streamId ?? null,
      title: input.title,
      description: input.description ?? null,
      visibility: input.visibility,
      publishAt: input.publishAt ? new Date(input.publishAt) : null,
      passwordHash: input.password ? hashVideoPassword(input.password) : null,
      emailGate: input.emailGate,
    })
    .returning();

  if (!created) throw new Error('Failed to create hosted video');
  revalidatePath('/videos');
  return { id: created.id };
}

export async function updateHostedVideoAction(raw: unknown) {
  const ctx = await forWorkspace('admin');
  const input = updateVideoSchema.parse(raw);
  const db = getDb();

  const [existing] = await db
    .select()
    .from(hostedVideos)
    .where(and(eq(hostedVideos.id, input.id), eq(hostedVideos.workspaceId, ctx.workspaceId)))
    .limit(1);
  if (!existing) throw new Error('Video not found');

  let passwordHash = existing.passwordHash;
  if (input.clearPassword) {
    passwordHash = null;
  } else if (input.password) {
    passwordHash = hashVideoPassword(input.password);
  }

  await db
    .update(hostedVideos)
    .set({
      title: input.title,
      description: input.description ?? null,
      visibility: input.visibility,
      publishAt: input.publishAt ? new Date(input.publishAt) : null,
      passwordHash,
      emailGate: input.emailGate,
      cta: input.cta,
    })
    .where(and(eq(hostedVideos.id, input.id), eq(hostedVideos.workspaceId, ctx.workspaceId)));

  revalidatePath('/videos');
  revalidatePath(`/videos/${input.id}`);
  return { ok: true };
}

export async function deleteHostedVideoAction(id: string) {
  const ctx = await forWorkspace('admin');
  const db = getDb();
  await db
    .delete(hostedVideos)
    .where(and(eq(hostedVideos.id, id), eq(hostedVideos.workspaceId, ctx.workspaceId)));
  revalidatePath('/videos');
  return { ok: true };
}
