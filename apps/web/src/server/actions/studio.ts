'use server';

import crypto from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { and, desc, eq, inArray, or } from 'drizzle-orm';
import {
  destinations,
  mediaItems,
  streamDestinations,
  streams,
  studioRooms,
  studioSetups,
} from '@castwave/db';
import {
  assertDestinationsPerStream,
  instantSlugSchema,
  PlanLimitError,
  studioGoLiveSchema,
  studioStagePatchSchema,
} from '@castwave/shared';
import { forWorkspace, getDb, withWorkspaceLock } from '@/server/db';
import {
  isLiveKitConfigured,
  signRenderToken,
  startRoomCompositeEgress,
  stopRoomEgress,
} from '@/server/livekit';
import type { ActionResult } from './auth';

export interface StudioRoomDTO {
  id: string;
  isInstant: boolean;
  slug: string | null;
  inviteToken: string;
  livekitRoom: string;
  layout: string;
  frameShape: string;
  orientation: string;
  stage: {
    activeBanner?: string | null;
    activeTicker?: string | null;
    showLogo?: boolean;
    showNames?: boolean;
  };
  setup: {
    brandColor: string;
    font: string;
    stylePreset: string;
    showNames: boolean;
  };
  renderToken: string;
}

export async function getStudioOverviewAction() {
  const ctx = await forWorkspace('cohost');
  const db = getDb();

  const rooms = await db
    .select()
    .from(studioRooms)
    .where(eq(studioRooms.workspaceId, ctx.workspaceId))
    .orderBy(desc(studioRooms.isInstant), desc(studioRooms.createdAt))
    .limit(20);

  const instant = rooms.find((r) => r.isInstant) ?? rooms[0] ?? null;

  return {
    instantRoom: instant
      ? {
          id: instant.id,
          slug: instant.slug,
          inviteToken: instant.inviteToken,
          livekitRoom: instant.livekitRoom,
        }
      : null,
    recentRooms: rooms.map((r) => ({
      id: r.id,
      isInstant: r.isInstant,
      slug: r.slug,
      inviteToken: r.inviteToken,
      layout: r.layout,
      orientation: r.orientation,
      createdAt: r.createdAt.toISOString(),
    })),
    maxGuests: ctx.plan.studioGuests,
    maxHeight: ctx.plan.maxHeight,
    planName: ctx.plan.name,
    livekitConfigured: isLiveKitConfigured(),
  };
}

export async function getStudioRoomAction(roomIdOrSlug: string): Promise<{
  room: StudioRoomDTO;
  maxGuests: number;
  maxDestinations: number;
  maxHeight: number;
  planName: string;
  userName: string;
  livekitConfigured: boolean;
  activeStream: {
    id: string;
    title: string;
    status: string;
    autoRecord: boolean;
  } | null;
} | null> {
  const ctx = await forWorkspace('cohost');
  const db = getDb();

  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    roomIdOrSlug
  );

  const [room] = await db
    .select()
    .from(studioRooms)
    .where(
      and(
        eq(studioRooms.workspaceId, ctx.workspaceId),
        isUuid
          ? or(eq(studioRooms.id, roomIdOrSlug), eq(studioRooms.slug, roomIdOrSlug))
          : eq(studioRooms.slug, roomIdOrSlug)
      )
    )
    .limit(1);

  if (!room) return null;

  const [setup] = room.setupId
    ? await db.select().from(studioSetups).where(eq(studioSetups.id, room.setupId)).limit(1)
    : [];

  const [activeStream] = await db
    .select({
      id: streams.id,
      title: streams.title,
      status: streams.status,
      autoRecord: streams.autoRecord,
    })
    .from(streams)
    .where(
      and(
        eq(streams.workspaceId, ctx.workspaceId),
        eq(streams.studioRoomId, room.id),
        inArray(streams.status, ['starting', 'live', 'ending'])
      )
    )
    .limit(1);

  return {
    room: {
      id: room.id,
      isInstant: room.isInstant,
      slug: room.slug,
      inviteToken: room.inviteToken,
      livekitRoom: room.livekitRoom,
      layout: room.layout,
      frameShape: room.frameShape,
      orientation: room.orientation,
      stage: (room.stage ?? {}) as StudioRoomDTO['stage'],
      setup: {
        brandColor: setup?.brandColor ?? '#4f46e5',
        font: setup?.font ?? 'Inter',
        stylePreset: setup?.stylePreset ?? 'classic',
        showNames: setup?.showNames ?? true,
      },
      renderToken: signRenderToken(room.id),
    },
    maxGuests: ctx.plan.studioGuests,
    maxDestinations: ctx.plan.maxDestinations,
    maxHeight: ctx.plan.maxHeight,
    planName: ctx.plan.name,
    userName: ctx.user.name || ctx.user.email.split('@')[0] || 'Host',
    livekitConfigured: isLiveKitConfigured(),
    activeStream: activeStream ?? null,
  };
}

export async function createStudioRoomAction(): Promise<ActionResult<{ roomId: string }>> {
  const ctx = await forWorkspace('cohost');
  const db = getDb();

  const [defaultSetup] = await db
    .select({ id: studioSetups.id })
    .from(studioSetups)
    .where(eq(studioSetups.workspaceId, ctx.workspaceId))
    .limit(1);

  const [created] = await db
    .insert(studioRooms)
    .values({
      workspaceId: ctx.workspaceId,
      isInstant: false,
      inviteToken: crypto.randomBytes(16).toString('hex'),
      setupId: defaultSetup?.id ?? null,
      livekitRoom: `studio-${crypto.randomUUID()}`,
    })
    .returning({ id: studioRooms.id });

  revalidatePath('/studio');
  return { ok: true, data: { roomId: created!.id } };
}

export async function setInstantSlugAction(slugInput: string): Promise<ActionResult<{ slug: string }>> {
  const ctx = await forWorkspace('admin');
  const parsed = instantSlugSchema.safeParse(slugInput);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid slug' };
  }

  const db = getDb();
  try {
    const [updated] = await db
      .update(studioRooms)
      .set({ slug: parsed.data })
      .where(and(eq(studioRooms.workspaceId, ctx.workspaceId), eq(studioRooms.isInstant, true)))
      .returning({ slug: studioRooms.slug });

    if (!updated?.slug) {
      return { ok: false, error: 'Instant Studio room not found' };
    }

    revalidatePath('/studio');
    revalidatePath('/');
    return { ok: true, data: { slug: updated.slug } };
  } catch {
    return { ok: false, error: 'That Instant Studio link is already taken. Try another slug.' };
  }
}

export async function regenerateInviteLinkAction(
  roomId: string
): Promise<ActionResult<{ inviteToken: string }>> {
  const ctx = await forWorkspace('admin');
  const db = getDb();

  const nextToken = crypto.randomBytes(16).toString('hex');
  const [updated] = await db
    .update(studioRooms)
    .set({ inviteToken: nextToken })
    .where(and(eq(studioRooms.id, roomId), eq(studioRooms.workspaceId, ctx.workspaceId)))
    .returning({ inviteToken: studioRooms.inviteToken });

  if (!updated) return { ok: false, error: 'Room not found' };
  revalidatePath(`/studio/${roomId}`);
  return { ok: true, data: { inviteToken: updated.inviteToken } };
}

export async function updateStageAction(input: {
  roomId: string;
  layout?: 'solo' | 'grid' | 'sidebar' | 'spotlight' | 'pip';
  frameShape?: 'rect' | 'rounded' | 'circle';
  orientation?: 'landscape' | 'portrait';
  stage?: {
    activeBanner?: string | null;
    activeTicker?: string | null;
    showLogo?: boolean;
    showNames?: boolean;
  };
}): Promise<ActionResult> {
  const ctx = await forWorkspace('cohost');
  const parsed = studioStagePatchSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid stage update' };
  }

  const db = getDb();
  const [existing] = await db
    .select()
    .from(studioRooms)
    .where(and(eq(studioRooms.id, parsed.data.roomId), eq(studioRooms.workspaceId, ctx.workspaceId)))
    .limit(1);

  if (!existing) return { ok: false, error: 'Studio room not found' };

  const mergedStage = {
    ...((existing.stage ?? {}) as Record<string, unknown>),
    ...(parsed.data.stage ?? {}),
  };

  await db
    .update(studioRooms)
    .set({
      ...(parsed.data.layout ? { layout: parsed.data.layout } : {}),
      ...(parsed.data.frameShape ? { frameShape: parsed.data.frameShape } : {}),
      ...(parsed.data.orientation ? { orientation: parsed.data.orientation } : {}),
      stage: mergedStage,
    })
    .where(eq(studioRooms.id, existing.id));

  return { ok: true };
}

export async function studioGoLiveAction(input: {
  roomId: string;
  title: string;
  destinationIds: string[];
  quality?: 720 | 1080;
  autoRecord?: boolean;
  recordingOnly?: boolean;
}): Promise<ActionResult<{ streamId: string; egressId: string | null }>> {
  const ctx = await forWorkspace('cohost');
  const parsed = studioGoLiveSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid studio settings' };
  }

  try {
    if (!parsed.data.recordingOnly) {
      assertDestinationsPerStream(ctx.plan, parsed.data.destinationIds.length);
    }

    const { streamId, livekitRoom, orientation, effectiveQuality, recordStorageKey } =
      await withWorkspaceLock(ctx.workspaceId, async (tx) => {
        const [room] = await tx
          .select()
          .from(studioRooms)
          .where(
            and(
              eq(studioRooms.id, parsed.data.roomId),
              eq(studioRooms.workspaceId, ctx.workspaceId)
            )
          )
          .limit(1);

        if (!room) throw new Error('Studio room not found');

        const destRows =
          parsed.data.destinationIds.length > 0 && !parsed.data.recordingOnly
            ? await tx
                .select()
                .from(destinations)
                .where(
                  and(
                    eq(destinations.workspaceId, ctx.workspaceId),
                    inArray(destinations.id, parsed.data.destinationIds),
                    eq(destinations.status, 'connected')
                  )
                )
            : [];

        const now = new Date();
        const maxEndAt = new Date(now.getTime() + ctx.plan.liveSessionMaxSeconds * 1000);
        const effQuality = Math.min(parsed.data.quality, ctx.plan.maxHeight) as 720 | 1080;

        const [created] = await tx
          .insert(streams)
          .values({
            workspaceId: ctx.workspaceId,
            createdBy: ctx.user.id,
            source: 'studio',
            studioRoomId: room.id,
            title: parsed.data.title,
            status: 'live',
            startedAt: now,
            maxEndAt,
            quality: effQuality,
            autoRecord: parsed.data.autoRecord || parsed.data.recordingOnly,
            options: { recording_only: parsed.data.recordingOnly },
          })
          .returning();

        const id = created!.id;
        await tx
          .update(streams)
          .set({ ingestPath: `s/${id}` })
          .where(eq(streams.id, id));

        if (destRows.length > 0) {
          await tx.insert(streamDestinations).values(
            destRows.map((d) => ({
              streamId: id,
              destinationId: d.id,
              status: 'live',
            }))
          );
        }

        const recKey =
          parsed.data.autoRecord || parsed.data.recordingOnly
            ? `${ctx.workspaceId}/recordings/${id}.mp4`
            : undefined;

        return {
          streamId: id,
          livekitRoom: room.livekitRoom,
          orientation: (room.orientation === 'portrait' ? 'portrait' : 'landscape') as
            | 'landscape'
            | 'portrait',
          effectiveQuality: effQuality,
          recordStorageKey: recKey,
        };
      });

    const appUrl = process.env.APP_URL || 'http://localhost:3000';
    const mediamtxRtmp = process.env.MEDIAMTX_RTMP_URL || 'rtmp://localhost:1935';
    const renderUrl = `${appUrl}/render/${parsed.data.roomId}?token=${encodeURIComponent(
      signRenderToken(parsed.data.roomId)
    )}`;

    const { egressId } = await startRoomCompositeEgress({
      livekitRoom,
      renderUrl,
      rtmpUrl: parsed.data.recordingOnly ? undefined : `${mediamtxRtmp}/s/${streamId}`,
      recordStorageKey,
      orientation,
      quality: effectiveQuality,
    });

    if (egressId || recordStorageKey) {
      const db = getDb();
      await db
        .update(streams)
        .set({
          options: {
            recording_only: parsed.data.recordingOnly,
            egress_id: egressId,
            recording_storage_key: recordStorageKey,
          },
        })
        .where(eq(streams.id, streamId));
    }

    revalidatePath('/streams');
    return { ok: true, data: { streamId, egressId } };
  } catch (err) {
    if (err instanceof PlanLimitError) {
      return {
        ok: false,
        error: err.message,
        code: err.code,
        requiredPlan: err.requiredPlan,
      };
    }
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to start studio broadcast' };
  }
}

export async function studioEndAction(streamId: string): Promise<
  ActionResult<{
    recordingMediaId: string | null;
    downloadUrl: string | null;
  }>
> {
  const ctx = await forWorkspace('cohost');
  const db = getDb();

  const [stream] = await db
    .select()
    .from(streams)
    .where(and(eq(streams.id, streamId), eq(streams.workspaceId, ctx.workspaceId)))
    .limit(1);

  if (!stream) return { ok: false, error: 'Stream not found' };

  const opts = (stream.options ?? {}) as Record<string, unknown>;
  if (typeof opts.egress_id === 'string' && opts.egress_id) {
    await stopRoomEgress(opts.egress_id);
  }

  let recordingMediaId: string | null = stream.recordingMediaId;
  let downloadUrl: string | null = null;

  if (stream.autoRecord && !recordingMediaId) {
    const storageKey =
      typeof opts.recording_storage_key === 'string'
        ? opts.recording_storage_key
        : `${ctx.workspaceId}/recordings/${stream.id}.mp4`;

    const durationSec = stream.startedAt
      ? Math.max(1, Math.round((Date.now() - stream.startedAt.getTime()) / 1000))
      : 1;

    const [media] = await db
      .insert(mediaItems)
      .values({
        workspaceId: ctx.workspaceId,
        kind: 'recording',
        source: 'studio',
        filename: `${stream.title.replace(/[^a-zA-Z0-9_-]+/g, '_')}.mp4`,
        mimeType: 'video/mp4',
        sizeBytes: 0,
        durationSeconds: durationSec.toFixed(3),
        storageKey,
        status: 'ready',
        uploadedBy: ctx.user.id,
      })
      .returning({ id: mediaItems.id });

    recordingMediaId = media!.id;
    downloadUrl = `/api/uploads/local/${storageKey}`;
  }

  await db
    .update(streams)
    .set({
      status: 'ended',
      endedAt: new Date(),
      recordingMediaId,
    })
    .where(eq(streams.id, stream.id));

  await db
    .update(streamDestinations)
    .set({ status: 'ended' })
    .where(eq(streamDestinations.streamId, stream.id));

  revalidatePath('/streams');
  revalidatePath('/content');
  return {
    ok: true,
    data: { recordingMediaId, downloadUrl },
  };
}
