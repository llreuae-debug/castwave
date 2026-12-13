'use server';

import crypto from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { and, count, desc, eq, inArray } from 'drizzle-orm';
import { destinations, streamDestinations, streamKeys, streams } from '@castwave/db';
import {
  assertDestinationsPerStream,
  assertFeatureEnabled,
  assertStreamKeySlot,
  createStreamKeySchema,
  encoderGoLiveSchema,
  PlanLimitError,
} from '@castwave/shared';
import { forWorkspace, getDb, withWorkspaceLock } from '@/server/db';
import type { ActionResult } from './auth';

export interface ActiveEncoderStreamDTO {
  id: string;
  title: string;
  status: string;
  startedAt: string | null;
  maxEndAt: string | null;
}

export interface StreamKeyDTO {
  id: string;
  name: string;
  key: string;
  isBackup: boolean;
  lastSeenAt: string | null;
  receiving: boolean;
  activeStream: ActiveEncoderStreamDTO | null;
}

export interface ServerUrlsByProtocol {
  rtmp: string;
  rtmps: string;
  srt: string;
  whip: string;
}

function getServerUrls(): ServerUrlsByProtocol {
  const host = process.env.MEDIA_PUBLIC_HOST || 'localhost';
  return {
    rtmp: `rtmp://${host}:1935/ingest`,
    rtmps: `rtmps://${host}:1936/ingest`,
    srt: `srt://${host}:8890?streamid=publish:ingest/`,
    whip: `https://${host}:8889/ingest/`,
  };
}

export async function listStreamKeysAction(): Promise<{
  keys: StreamKeyDTO[];
  serverUrls: ServerUrlsByProtocol;
  maxStreamKeys: number;
  allowedIngest: string[];
  liveSessionMaxSeconds: number;
  maxHeight: number;
  planName: string;
  workspaceId: string;
}> {
  const ctx = await forWorkspace('cohost');
  const db = getDb();

  const rows = await db
    .select()
    .from(streamKeys)
    .where(eq(streamKeys.workspaceId, ctx.workspaceId))
    .orderBy(desc(streamKeys.createdAt));

  const activeStreams = await db
    .select({
      id: streams.id,
      title: streams.title,
      status: streams.status,
      startedAt: streams.startedAt,
      maxEndAt: streams.maxEndAt,
      streamKeyId: streams.streamKeyId,
    })
    .from(streams)
    .where(
      and(
        eq(streams.workspaceId, ctx.workspaceId),
        inArray(streams.status, ['starting', 'live', 'ending'])
      )
    );

  const activeByKey = new Map<string, ActiveEncoderStreamDTO>();
  for (const s of activeStreams) {
    if (s.streamKeyId) {
      activeByKey.set(s.streamKeyId, {
        id: s.id,
        title: s.title,
        status: s.status,
        startedAt: s.startedAt ? s.startedAt.toISOString() : null,
        maxEndAt: s.maxEndAt ? s.maxEndAt.toISOString() : null,
      });
    }
  }

  return {
    keys: rows.map((k) => ({
      id: k.id,
      name: k.name,
      key: k.key,
      isBackup: k.isBackup,
      lastSeenAt: k.lastSeenAt ? k.lastSeenAt.toISOString() : null,
      receiving: k.lastSeenAt !== null,
      activeStream: activeByKey.get(k.id) ?? null,
    })),
    serverUrls: getServerUrls(),
    maxStreamKeys: ctx.plan.streamKeys,
    allowedIngest: ctx.plan.allowedIngest,
    liveSessionMaxSeconds: ctx.plan.liveSessionMaxSeconds,
    maxHeight: ctx.plan.maxHeight,
    planName: ctx.plan.name,
    workspaceId: ctx.workspaceId,
  };
}

export async function createStreamKeyAction(input: {
  name: string;
}): Promise<ActionResult<StreamKeyDTO>> {
  const ctx = await forWorkspace('admin');
  const parsed = createStreamKeySchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid key name' };
  }

  try {
    const created = await withWorkspaceLock(ctx.workspaceId, async (tx) => {
      const [cnt] = await tx
        .select({ value: count() })
        .from(streamKeys)
        .where(and(eq(streamKeys.workspaceId, ctx.workspaceId), eq(streamKeys.isBackup, false)));

      assertStreamKeySlot(ctx.plan, Number(cnt?.value ?? 0));

      const rawKey = crypto.randomBytes(24).toString('hex');
      const [row] = await tx
        .insert(streamKeys)
        .values({
          workspaceId: ctx.workspaceId,
          name: parsed.data.name,
          key: rawKey,
          isBackup: false,
        })
        .returning();

      return row!;
    });

    revalidatePath('/stream-keys');
    return {
      ok: true,
      data: {
        id: created.id,
        name: created.name,
        key: created.key,
        isBackup: created.isBackup,
        lastSeenAt: null,
        receiving: false,
        activeStream: null,
      },
    };
  } catch (err) {
    if (err instanceof PlanLimitError) {
      return {
        ok: false,
        error: err.message,
        code: err.code,
        requiredPlan: err.requiredPlan,
      };
    }
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to create stream key' };
  }
}

export async function createBackupStreamKeyAction(
  primaryKeyId: string
): Promise<ActionResult<StreamKeyDTO>> {
  const ctx = await forWorkspace('admin');
  try {
    assertFeatureEnabled(ctx.plan, 'backup_key', 'enterprise', 'Backup Stream Keys');
  } catch (err) {
    if (err instanceof PlanLimitError) {
      return { ok: false, error: err.message, code: err.code, requiredPlan: err.requiredPlan };
    }
    throw err;
  }

  const db = getDb();
  const [primary] = await db
    .select()
    .from(streamKeys)
    .where(
      and(
        eq(streamKeys.id, primaryKeyId),
        eq(streamKeys.workspaceId, ctx.workspaceId),
        eq(streamKeys.isBackup, false)
      )
    )
    .limit(1);

  if (!primary) return { ok: false, error: 'Primary stream key not found' };

  const rawKey = crypto.randomBytes(24).toString('hex');
  const [created] = await db
    .insert(streamKeys)
    .values({
      workspaceId: ctx.workspaceId,
      name: `${primary.name} (Backup)`,
      key: rawKey,
      isBackup: true,
      primaryKeyId: primary.id,
    })
    .returning();

  revalidatePath('/stream-keys');
  return {
    ok: true,
    data: {
      id: created!.id,
      name: created!.name,
      key: created!.key,
      isBackup: created!.isBackup,
      lastSeenAt: null,
      receiving: false,
      activeStream: null,
    },
  };
}

export async function rotateStreamKeyAction(id: string): Promise<ActionResult<{ key: string }>> {
  const ctx = await forWorkspace('admin');
  const db = getDb();

  const [active] = await db
    .select({ id: streams.id })
    .from(streams)
    .where(
      and(
        eq(streams.workspaceId, ctx.workspaceId),
        eq(streams.streamKeyId, id),
        inArray(streams.status, ['starting', 'live', 'ending'])
      )
    )
    .limit(1);

  if (active) {
    return { ok: false, error: 'Cannot rotate a stream key while a broadcast is live on it.' };
  }

  const newKey = crypto.randomBytes(24).toString('hex');
  const [updated] = await db
    .update(streamKeys)
    .set({ key: newKey, lastSeenAt: null })
    .where(and(eq(streamKeys.id, id), eq(streamKeys.workspaceId, ctx.workspaceId)))
    .returning();

  if (!updated) {
    return { ok: false, error: 'Stream key not found' };
  }

  revalidatePath('/stream-keys');
  return { ok: true, data: { key: updated.key } };
}

export async function deleteStreamKeyAction(id: string): Promise<ActionResult> {
  const ctx = await forWorkspace('admin');

  return withWorkspaceLock(ctx.workspaceId, async (tx) => {
    const allKeys = await tx
      .select({ id: streamKeys.id })
      .from(streamKeys)
      .where(eq(streamKeys.workspaceId, ctx.workspaceId));

    if (allKeys.length <= 1) {
      return { ok: false, error: 'You must keep at least one stream key in your workspace.' };
    }

    const [active] = await tx
      .select({ id: streams.id })
      .from(streams)
      .where(
        and(
          eq(streams.workspaceId, ctx.workspaceId),
          eq(streams.streamKeyId, id),
          inArray(streams.status, ['starting', 'live', 'ending'])
        )
      )
      .limit(1);

    if (active) {
      return { ok: false, error: 'End the active broadcast before deleting this stream key.' };
    }

    await tx
      .delete(streamKeys)
      .where(and(eq(streamKeys.id, id), eq(streamKeys.workspaceId, ctx.workspaceId)));

    revalidatePath('/stream-keys');
    return { ok: true };
  });
}

export async function encoderGoLiveAction(input: {
  streamKeyId: string;
  title: string;
  description?: string;
  destinationIds: string[];
  quality?: 720 | 1080;
}): Promise<ActionResult<{ streamId: string }>> {
  const ctx = await forWorkspace('cohost');
  const parsed = encoderGoLiveSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid broadcast settings' };
  }

  try {
    assertDestinationsPerStream(ctx.plan, parsed.data.destinationIds.length);

    const streamId = await withWorkspaceLock(ctx.workspaceId, async (tx) => {
      const [keyRow] = await tx
        .select()
        .from(streamKeys)
        .where(
          and(
            eq(streamKeys.id, parsed.data.streamKeyId),
            eq(streamKeys.workspaceId, ctx.workspaceId)
          )
        )
        .limit(1);

      if (!keyRow) {
        throw new Error('Stream key not found');
      }

      if (!keyRow.lastSeenAt) {
        throw new Error('No encoder signal detected yet. Start streaming from OBS first.');
      }

      const [existingActive] = await tx
        .select({ id: streams.id })
        .from(streams)
        .where(
          and(
            eq(streams.streamKeyId, keyRow.id),
            inArray(streams.status, ['starting', 'live', 'ending'])
          )
        )
        .limit(1);

      if (existingActive) {
        throw new Error('A live broadcast is already running on this stream key.');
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

      const ingestPath = `ingest/${keyRow.key}`;

      // Free up unique ingest_path from any finished stream on this key
      await tx
        .update(streams)
        .set({ ingestPath: null })
        .where(
          and(
            eq(streams.ingestPath, ingestPath),
            inArray(streams.status, ['draft', 'ended', 'failed', 'cancelled'])
          )
        );

      const now = new Date();
      const maxEndAt = new Date(now.getTime() + ctx.plan.liveSessionMaxSeconds * 1000);
      const effectiveQuality = Math.min(parsed.data.quality, ctx.plan.maxHeight) as 720 | 1080;

      const [created] = await tx
        .insert(streams)
        .values({
          workspaceId: ctx.workspaceId,
          createdBy: ctx.user.id,
          source: 'encoder',
          title: parsed.data.title,
          description: parsed.data.description || null,
          status: 'starting',
          startedAt: now,
          maxEndAt,
          quality: effectiveQuality,
          streamKeyId: keyRow.id,
          ingestPath,
        })
        .returning();

      await tx.insert(streamDestinations).values(
        destRows.map((d) => ({
          streamId: created!.id,
          destinationId: d.id,
          status: 'pending',
        }))
      );

      return created!.id;
    });

    revalidatePath('/stream-keys');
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
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to go live' };
  }
}

export async function endEncoderStreamAction(streamId: string): Promise<ActionResult> {
  const ctx = await forWorkspace('cohost');
  const db = getDb();

  const [updated] = await db
    .update(streams)
    .set({ status: 'ending' })
    .where(
      and(
        eq(streams.id, streamId),
        eq(streams.workspaceId, ctx.workspaceId),
        inArray(streams.status, ['starting', 'live'])
      )
    )
    .returning();

  if (!updated) {
    return { ok: false, error: 'Stream is not currently live' };
  }

  revalidatePath('/stream-keys');
  revalidatePath('/streams');
  return { ok: true };
}
