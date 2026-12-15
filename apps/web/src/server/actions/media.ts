'use server';

import crypto from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { and, desc, eq, sql } from 'drizzle-orm';
import { mediaItems, workspaces } from '@castwave/db';
import {
  assertStorageQuota,
  completeUploadSchema,
  createUploadSchema,
  PlanLimitError,
} from '@castwave/shared';
import { forWorkspace, getDb, withWorkspaceLock } from '@/server/db';
import {
  completeMultipartUpload,
  deleteStoredObject,
  initMultipartUpload,
  type MultipartInitResult,
} from '@/server/storage';
import type { ActionResult } from './auth';

export interface MediaItemDTO {
  id: string;
  kind: string;
  source: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  durationSeconds: number | null;
  width: number | null;
  height: number | null;
  status: string;
  error: string | null;
  createdAt: string;
}

export async function listMediaAction(): Promise<{
  items: MediaItemDTO[];
  storageUsedBytes: number;
  storageLimitBytes: number;
  prerecordedMaxSeconds: number;
}> {
  const ctx = await forWorkspace('cohost');
  const db = getDb();

  const rows = await db
    .select()
    .from(mediaItems)
    .where(eq(mediaItems.workspaceId, ctx.workspaceId))
    .orderBy(desc(mediaItems.createdAt));

  return {
    items: rows.map((r) => ({
      id: r.id,
      kind: r.kind,
      source: r.source,
      filename: r.filename,
      mimeType: r.mimeType,
      sizeBytes: r.sizeBytes,
      durationSeconds: r.durationSeconds ? Number(r.durationSeconds) : null,
      width: r.width,
      height: r.height,
      status: r.status,
      error: r.error,
      createdAt: r.createdAt.toISOString(),
    })),
    storageUsedBytes: ctx.storageUsedBytes,
    storageLimitBytes: ctx.plan.storageBytes,
    prerecordedMaxSeconds: ctx.plan.prerecordedMaxSeconds,
  };
}

export async function getMediaStatusAction(mediaId: string): Promise<MediaItemDTO | null> {
  const ctx = await forWorkspace('cohost');
  const db = getDb();
  const [r] = await db
    .select()
    .from(mediaItems)
    .where(and(eq(mediaItems.id, mediaId), eq(mediaItems.workspaceId, ctx.workspaceId)))
    .limit(1);

  if (!r) return null;
  return {
    id: r.id,
    kind: r.kind,
    source: r.source,
    filename: r.filename,
    mimeType: r.mimeType,
    sizeBytes: r.sizeBytes,
    durationSeconds: r.durationSeconds ? Number(r.durationSeconds) : null,
    width: r.width,
    height: r.height,
    status: r.status,
    error: r.error,
    createdAt: r.createdAt.toISOString(),
  };
}

export async function createUploadAction(input: {
  filename: string;
  sizeBytes: number;
  mimeType: string;
  kind?: 'video' | 'recording' | 'image' | 'audio' | 'logo' | 'background' | 'captions';
}): Promise<ActionResult<{ mediaId: string; storageKey: string; upload: MultipartInitResult }>> {
  const ctx = await forWorkspace('cohost');
  const parsed = createUploadSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid file' };
  }

  try {
    const safeName = parsed.data.filename.replace(/[^a-zA-Z0-9._-]+/g, '_');
    const storageKey = `${ctx.workspaceId}/${crypto.randomUUID()}-${safeName}`;

    const media = await withWorkspaceLock(ctx.workspaceId, async (tx) => {
      const [ws] = await tx
        .select({ storageUsedBytes: workspaces.storageUsedBytes })
        .from(workspaces)
        .where(eq(workspaces.id, ctx.workspaceId))
        .limit(1);

      assertStorageQuota(ctx.plan, ws?.storageUsedBytes ?? 0, parsed.data.sizeBytes);

      const [row] = await tx
        .insert(mediaItems)
        .values({
          workspaceId: ctx.workspaceId,
          kind: parsed.data.kind,
          source: 'upload',
          filename: parsed.data.filename,
          mimeType: parsed.data.mimeType,
          sizeBytes: parsed.data.sizeBytes,
          storageKey,
          status: 'uploading',
          uploadedBy: ctx.user.id,
        })
        .returning();

      return row!;
    });

    const upload = await initMultipartUpload({
      storageKey,
      mimeType: parsed.data.mimeType,
      sizeBytes: parsed.data.sizeBytes,
    });

    return {
      ok: true,
      data: {
        mediaId: media.id,
        storageKey,
        upload,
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
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to initiate upload' };
  }
}

export async function completeUploadAction(input: {
  mediaId: string;
  uploadId: string;
  parts?: Array<{ partNumber: number; etag: string }>;
  durationSeconds?: number;
  width?: number;
  height?: number;
}): Promise<ActionResult<MediaItemDTO>> {
  const ctx = await forWorkspace('cohost');
  const parsed = completeUploadSchema.safeParse({
    mediaId: input.mediaId,
    parts: input.parts,
  });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid upload completion' };
  }

  const db = getDb();
  const [item] = await db
    .select()
    .from(mediaItems)
    .where(and(eq(mediaItems.id, parsed.data.mediaId), eq(mediaItems.workspaceId, ctx.workspaceId)))
    .limit(1);

  if (!item || !item.storageKey) {
    return { ok: false, error: 'Media item not found' };
  }

  await completeMultipartUpload({
    storageKey: item.storageKey,
    uploadId: input.uploadId,
    parts: parsed.data.parts ?? [],
  });

  const hasBrowserMetadata =
    typeof input.durationSeconds === 'number' && Number.isFinite(input.durationSeconds);
  const nextStatus =
    input.uploadId === 'vercel_blob' || process.env.VERCEL || hasBrowserMetadata
      ? 'ready'
      : 'processing';

  const [updated] = await db.transaction(async (tx) => {
    await tx
      .update(workspaces)
      .set({
        storageUsedBytes: sql`${workspaces.storageUsedBytes} + ${item.sizeBytes}`,
      })
      .where(eq(workspaces.id, ctx.workspaceId));

    return tx
      .update(mediaItems)
      .set({
        status: nextStatus,
        ...(hasBrowserMetadata
          ? { durationSeconds: input.durationSeconds!.toFixed(3) }
          : {}),
        ...(typeof input.width === 'number' && input.width > 0 ? { width: input.width } : {}),
        ...(typeof input.height === 'number' && input.height > 0 ? { height: input.height } : {}),
      })
      .where(and(eq(mediaItems.id, item.id), eq(mediaItems.workspaceId, ctx.workspaceId)))
      .returning();
  });

  revalidatePath('/content');
  revalidatePath('/streams/new');

  return {
    ok: true,
    data: {
      id: updated!.id,
      kind: updated!.kind,
      source: updated!.source,
      filename: updated!.filename,
      mimeType: updated!.mimeType,
      sizeBytes: updated!.sizeBytes,
      durationSeconds: updated!.durationSeconds ? Number(updated!.durationSeconds) : null,
      width: updated!.width,
      height: updated!.height,
      status: updated!.status,
      error: updated!.error,
      createdAt: updated!.createdAt.toISOString(),
    },
  };
}

export async function deleteMediaAction(mediaId: string): Promise<ActionResult> {
  const ctx = await forWorkspace('admin');
  const db = getDb();

  const [item] = await db
    .select()
    .from(mediaItems)
    .where(and(eq(mediaItems.id, mediaId), eq(mediaItems.workspaceId, ctx.workspaceId)))
    .limit(1);

  if (!item) return { ok: false, error: 'Media item not found' };

  try {
    await db.transaction(async (tx) => {
      await tx
        .delete(mediaItems)
        .where(and(eq(mediaItems.id, mediaId), eq(mediaItems.workspaceId, ctx.workspaceId)));

      await tx
        .update(workspaces)
        .set({
          storageUsedBytes: sql`greatest(0, ${workspaces.storageUsedBytes} - ${item.sizeBytes})`,
        })
        .where(eq(workspaces.id, ctx.workspaceId));
    });

    if (item.storageKey) {
      await deleteStoredObject(item.storageKey).catch(() => {});
    }

    revalidatePath('/content');
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: 'This video is currently used by a scheduled stream and cannot be deleted.',
    };
  }
}
