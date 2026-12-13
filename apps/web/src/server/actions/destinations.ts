'use server';

import { revalidatePath } from 'next/cache';
import { and, count, desc, eq, ne } from 'drizzle-orm';
import { destinations } from '@castwave/db';
import {
  assertDestinationSlot,
  customRtmpSchema,
  encrypt,
  PlanLimitError,
} from '@castwave/shared';
import { forWorkspace, getDb, withWorkspaceLock } from '@/server/db';
import type { ActionResult } from './auth';

export interface DestinationDTO {
  id: string;
  platform: string;
  targetKind: string;
  displayName: string;
  rtmpUrl: string | null;
  status: string;
  lastError: string | null;
  createdAt: string;
}

export async function listDestinationsAction(): Promise<{
  destinations: DestinationDTO[];
  maxDestinations: number;
  planName: string;
}> {
  const ctx = await forWorkspace('cohost');
  const db = getDb();

  const rows = await db
    .select({
      id: destinations.id,
      platform: destinations.platform,
      targetKind: destinations.targetKind,
      displayName: destinations.displayName,
      rtmpUrl: destinations.rtmpUrl,
      status: destinations.status,
      lastError: destinations.lastError,
      createdAt: destinations.createdAt,
    })
    .from(destinations)
    .where(and(eq(destinations.workspaceId, ctx.workspaceId), ne(destinations.status, 'disconnected')))
    .orderBy(desc(destinations.createdAt));

  return {
    destinations: rows.map((r) => ({
      ...r,
      createdAt: r.createdAt.toISOString(),
    })),
    maxDestinations: ctx.plan.maxDestinations,
    planName: ctx.plan.name,
  };
}

export async function addCustomRtmpAction(input: {
  displayName: string;
  rtmpUrl: string;
  streamKey: string;
}): Promise<ActionResult<DestinationDTO>> {
  const ctx = await forWorkspace('admin');
  const parsed = customRtmpSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid RTMP details' };
  }

  try {
    const created = await withWorkspaceLock(ctx.workspaceId, async (tx) => {
      const [cnt] = await tx
        .select({ value: count() })
        .from(destinations)
        .where(
          and(eq(destinations.workspaceId, ctx.workspaceId), ne(destinations.status, 'disconnected'))
        );

      assertDestinationSlot(ctx.plan, Number(cnt?.value ?? 0));

      const encryptedKey = encrypt(parsed.data.streamKey);

      const [row] = await tx
        .insert(destinations)
        .values({
          workspaceId: ctx.workspaceId,
          platform: 'custom_rtmp',
          targetKind: 'rtmp',
          displayName: parsed.data.displayName,
          rtmpUrl: parsed.data.rtmpUrl,
          streamKeyEnc: encryptedKey,
          status: 'connected',
          createdBy: ctx.user.id,
        })
        .returning({
          id: destinations.id,
          platform: destinations.platform,
          targetKind: destinations.targetKind,
          displayName: destinations.displayName,
          rtmpUrl: destinations.rtmpUrl,
          status: destinations.status,
          lastError: destinations.lastError,
          createdAt: destinations.createdAt,
        });

      return row!;
    });

    revalidatePath('/destinations');
    revalidatePath('/streams/new');
    return {
      ok: true,
      data: {
        ...created,
        createdAt: created.createdAt.toISOString(),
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
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to add destination' };
  }
}

export async function disconnectDestinationAction(id: string): Promise<ActionResult> {
  const ctx = await forWorkspace('admin');
  const db = getDb();

  await db
    .update(destinations)
    .set({ status: 'disconnected' })
    .where(and(eq(destinations.id, id), eq(destinations.workspaceId, ctx.workspaceId)));

  revalidatePath('/destinations');
  revalidatePath('/streams/new');
  return { ok: true };
}
