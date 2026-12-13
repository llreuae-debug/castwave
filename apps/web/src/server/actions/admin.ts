'use server';

import { revalidatePath } from 'next/cache';
import { and, asc, desc, eq, inArray, ne, sql } from 'drizzle-orm';
import { z } from 'zod';
import {
  destinations,
  getDb,
  mediaItems,
  notifications,
  plans,
  streamKeys,
  streams,
  usagePeriods,
  users,
  workspaceAddons,
  workspaces,
} from '@castwave/db';
import { requireAdmin } from '@/server/admin';
import { deleteStoredObject } from '@/server/storage';
import type { ActionResult } from './auth';

const updateWorkspacePlanSchema = z.object({
  workspaceId: z.string().uuid(),
  planCode: z.enum(['free', 'basic', 'standard', 'professional', 'enterprise']),
  subscriptionStatus: z.enum(['none', 'active', 'trialing', 'past_due', 'paused', 'canceled']),
});

const setAddonSchema = z.object({
  workspaceId: z.string().uuid(),
  kind: z.enum(['destinations_5', 'seats_2', 'storage_10gb', 'bandwidth_1tb', 'stream_24x7']),
  quantity: z.number().int().min(0).max(50),
});

const updatePlanSchema = z.object({
  code: z.enum(['free', 'basic', 'standard', 'professional', 'enterprise']),
  priceMonthCents: z.number().int().min(0).max(10_000_000),
  priceYearCents: z.number().int().min(0).max(100_000_000),
  maxDestinations: z.number().int().min(1).max(500),
  maxHeight: z.union([z.literal(720), z.literal(1080)]),
  seats: z.number().int().min(1).max(500),
  storageBytes: z.number().int().min(100_000_000),
  bandwidthBytesMonth: z.number().int().min(1_000_000_000),
  prerecordedMaxSeconds: z.number().int().min(60).max(864000),
  liveSessionMaxSeconds: z.number().int().min(300).max(864000),
  streamKeys: z.number().int().min(1).max(100),
  studioGuests: z.number().int().min(1).max(100),
  scheduledCap: z.number().int().min(1).max(1000).nullable(),
  allowedIngest: z.array(z.enum(['rtmp', 'rtmps', 'srt', 'whip'])).min(1),
});

const broadcastNotificationSchema = z.object({
  workspaceId: z.string().uuid().optional(),
  title: z.string().trim().min(1, 'Title is required').max(120),
  message: z.string().trim().min(1, 'Message is required').max(1000),
});

export interface AdminDashboardData {
  metrics: {
    totalUsers: number;
    suspendedUsers: number;
    totalWorkspaces: number;
    liveStreams: number;
    scheduledStreams: number;
    connectedDestinations: number;
    totalStorageBytes: number;
    monthlyEgressBytes: number;
  };
  workspaces: Array<{
    id: string;
    name: string;
    ownerEmail: string;
    planCode: string;
    subscriptionStatus: string;
    storageUsedBytes: number;
    egressBytes: number;
    destinationCount: number;
    streamCount: number;
    keyCount: number;
    addons: Array<{ kind: string; quantity: number }>;
    createdAt: string;
  }>;
  users: Array<{
    id: string;
    email: string;
    name: string | null;
    suspended: boolean;
    createdAt: string;
  }>;
  streams: Array<{
    id: string;
    workspaceName: string;
    title: string;
    source: string;
    status: string;
    quality: number;
    scheduledAt: string | null;
    startedAt: string | null;
    endedAt: string | null;
    failureReason: string | null;
  }>;
  plans: Array<{
    code: string;
    name: string;
    priceMonthCents: number;
    priceYearCents: number;
    maxDestinations: number;
    maxHeight: number;
    seats: number;
    storageBytes: number;
    bandwidthBytesMonth: number;
    prerecordedMaxSeconds: number;
    liveSessionMaxSeconds: number;
    streamKeys: number;
    studioGuests: number;
    scheduledCap: number | null;
    allowedIngest: string[];
    features: string[];
  }>;
  destinations: Array<{
    id: string;
    workspaceName: string;
    platform: string;
    displayName: string;
    rtmpUrl: string | null;
    status: string;
    createdAt: string;
  }>;
  media: Array<{
    id: string;
    workspaceName: string;
    filename: string;
    sizeBytes: number;
    durationSeconds: number | null;
    status: string;
    createdAt: string;
  }>;
}

export async function getAdminDashboardAction(): Promise<AdminDashboardData> {
  await requireAdmin();
  const db = getDb();

  const now = new Date();
  const monthStart = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}-01`;

  const [
    allUsers,
    allWorkspaces,
    allAddons,
    allUsage,
    allDests,
    allStreams,
    allKeys,
    allPlans,
    allMedia,
  ] = await Promise.all([
    db.select().from(users).orderBy(desc(users.createdAt)).limit(200),
    db.select().from(workspaces).orderBy(desc(workspaces.createdAt)).limit(200),
    db.select().from(workspaceAddons),
    db.select().from(usagePeriods).where(eq(usagePeriods.periodStart, monthStart)),
    db
      .select({
        id: destinations.id,
        workspaceId: destinations.workspaceId,
        platform: destinations.platform,
        displayName: destinations.displayName,
        rtmpUrl: destinations.rtmpUrl,
        status: destinations.status,
        createdAt: destinations.createdAt,
      })
      .from(destinations)
      .orderBy(desc(destinations.createdAt))
      .limit(200),
    db.select().from(streams).orderBy(desc(streams.createdAt)).limit(200),
    db.select({ id: streamKeys.id, workspaceId: streamKeys.workspaceId }).from(streamKeys),
    db.select().from(plans).orderBy(asc(plans.sort)),
    db.select().from(mediaItems).orderBy(desc(mediaItems.createdAt)).limit(200),
  ]);

  const userById = new Map(allUsers.map((u) => [u.id, u]));
  const wsById = new Map(allWorkspaces.map((w) => [w.id, w]));

  const addonsByWs = new Map<string, Array<{ kind: string; quantity: number }>>();
  for (const a of allAddons) {
    const list = addonsByWs.get(a.workspaceId) ?? [];
    list.push({ kind: a.kind, quantity: a.quantity });
    addonsByWs.set(a.workspaceId, list);
  }

  const egressByWs = new Map(allUsage.map((u) => [u.workspaceId, u.egressBytes]));

  const destCountByWs = new Map<string, number>();
  for (const d of allDests) {
    if (d.status !== 'disconnected') {
      destCountByWs.set(d.workspaceId, (destCountByWs.get(d.workspaceId) ?? 0) + 1);
    }
  }

  const streamCountByWs = new Map<string, number>();
  for (const s of allStreams) {
    streamCountByWs.set(s.workspaceId, (streamCountByWs.get(s.workspaceId) ?? 0) + 1);
  }

  const keyCountByWs = new Map<string, number>();
  for (const k of allKeys) {
    keyCountByWs.set(k.workspaceId, (keyCountByWs.get(k.workspaceId) ?? 0) + 1);
  }

  const liveStreams = allStreams.filter((s) => ['starting', 'live'].includes(s.status)).length;
  const scheduledStreams = allStreams.filter((s) => s.status === 'scheduled').length;
  const connectedDestinations = allDests.filter((d) => d.status === 'connected').length;
  const totalStorageBytes = allWorkspaces.reduce((acc, w) => acc + w.storageUsedBytes, 0);
  const monthlyEgressBytes = allUsage.reduce((acc, u) => acc + u.egressBytes, 0);

  return {
    metrics: {
      totalUsers: allUsers.length,
      suspendedUsers: allUsers.filter((u) => u.deletedAt !== null).length,
      totalWorkspaces: allWorkspaces.length,
      liveStreams,
      scheduledStreams,
      connectedDestinations,
      totalStorageBytes,
      monthlyEgressBytes,
    },
    workspaces: allWorkspaces.map((w) => ({
      id: w.id,
      name: w.name,
      ownerEmail: userById.get(w.ownerId)?.email ?? 'Unknown',
      planCode: w.planCode,
      subscriptionStatus: w.subscriptionStatus,
      storageUsedBytes: w.storageUsedBytes,
      egressBytes: egressByWs.get(w.id) ?? 0,
      destinationCount: destCountByWs.get(w.id) ?? 0,
      streamCount: streamCountByWs.get(w.id) ?? 0,
      keyCount: keyCountByWs.get(w.id) ?? 0,
      addons: addonsByWs.get(w.id) ?? [],
      createdAt: w.createdAt.toISOString(),
    })),
    users: allUsers.map((u) => ({
      id: u.id,
      email: u.email,
      name: u.name,
      suspended: u.deletedAt !== null,
      createdAt: u.createdAt.toISOString(),
    })),
    streams: allStreams.map((s) => ({
      id: s.id,
      workspaceName: wsById.get(s.workspaceId)?.name ?? 'Unknown',
      title: s.title,
      source: s.source,
      status: s.status,
      quality: s.quality,
      scheduledAt: s.scheduledAt ? s.scheduledAt.toISOString() : null,
      startedAt: s.startedAt ? s.startedAt.toISOString() : null,
      endedAt: s.endedAt ? s.endedAt.toISOString() : null,
      failureReason: s.failureReason,
    })),
    plans: allPlans.map((p) => ({
      code: p.code,
      name: p.name,
      priceMonthCents: p.priceMonthCents,
      priceYearCents: p.priceYearCents,
      maxDestinations: p.maxDestinations,
      maxHeight: p.maxHeight,
      seats: p.seats,
      storageBytes: p.storageBytes,
      bandwidthBytesMonth: p.bandwidthBytesMonth,
      prerecordedMaxSeconds: p.prerecordedMaxSeconds,
      liveSessionMaxSeconds: p.liveSessionMaxSeconds,
      streamKeys: p.streamKeys,
      studioGuests: p.studioGuests,
      scheduledCap: p.scheduledCap,
      allowedIngest: p.allowedIngest,
      features: p.features,
    })),
    destinations: allDests
      .filter((d) => d.status !== 'disconnected')
      .map((d) => ({
        id: d.id,
        workspaceName: wsById.get(d.workspaceId)?.name ?? 'Unknown',
        platform: d.platform,
        displayName: d.displayName,
        rtmpUrl: d.rtmpUrl,
        status: d.status,
        createdAt: d.createdAt.toISOString(),
      })),
    media: allMedia.map((m) => ({
      id: m.id,
      workspaceName: wsById.get(m.workspaceId)?.name ?? 'Unknown',
      filename: m.filename,
      sizeBytes: m.sizeBytes,
      durationSeconds: m.durationSeconds ? Number(m.durationSeconds) : null,
      status: m.status,
      createdAt: m.createdAt.toISOString(),
    })),
  };
}

export async function adminUpdateWorkspacePlanAction(
  input: z.infer<typeof updateWorkspacePlanSchema>
): Promise<ActionResult> {
  await requireAdmin();
  const parsed = updateWorkspacePlanSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid input' };
  }

  const db = getDb();
  await db
    .update(workspaces)
    .set({
      planCode: parsed.data.planCode,
      subscriptionStatus: parsed.data.subscriptionStatus,
    })
    .where(eq(workspaces.id, parsed.data.workspaceId));

  revalidatePath('/admin');
  revalidatePath('/');
  revalidatePath('/destinations');
  revalidatePath('/stream-keys');
  return { ok: true };
}

export async function adminSetWorkspaceAddonAction(
  input: z.infer<typeof setAddonSchema>
): Promise<ActionResult> {
  await requireAdmin();
  const parsed = setAddonSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid add-on input' };
  }

  const db = getDb();
  if (parsed.data.quantity === 0) {
    await db
      .delete(workspaceAddons)
      .where(
        and(
          eq(workspaceAddons.workspaceId, parsed.data.workspaceId),
          eq(workspaceAddons.kind, parsed.data.kind)
        )
      );
  } else {
    await db
      .insert(workspaceAddons)
      .values({
        workspaceId: parsed.data.workspaceId,
        kind: parsed.data.kind,
        quantity: parsed.data.quantity,
      })
      .onConflictDoUpdate({
        target: [workspaceAddons.workspaceId, workspaceAddons.kind],
        set: { quantity: parsed.data.quantity },
      });
  }

  revalidatePath('/admin');
  return { ok: true };
}

export async function adminResetWorkspaceUsageAction(workspaceId: string): Promise<ActionResult> {
  await requireAdmin();
  const parsedId = z.string().uuid().safeParse(workspaceId);
  if (!parsedId.success) return { ok: false, error: 'Invalid workspace ID' };

  const db = getDb();
  const now = new Date();
  const monthStart = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}-01`;

  await db.transaction(async (tx) => {
    await tx
      .update(usagePeriods)
      .set({ egressBytes: 0, streamSeconds: 0 })
      .where(and(eq(usagePeriods.workspaceId, parsedId.data), eq(usagePeriods.periodStart, monthStart)));

    const [sumRow] = await tx
      .select({
        total: sql<number>`coalesce(sum(${mediaItems.sizeBytes}), 0)::bigint`,
      })
      .from(mediaItems)
      .where(eq(mediaItems.workspaceId, parsedId.data));

    await tx
      .update(workspaces)
      .set({ storageUsedBytes: Number(sumRow?.total ?? 0) })
      .where(eq(workspaces.id, parsedId.data));
  });

  revalidatePath('/admin');
  return { ok: true };
}

export async function adminDeleteWorkspaceAction(workspaceId: string): Promise<ActionResult> {
  await requireAdmin();
  const parsedId = z.string().uuid().safeParse(workspaceId);
  if (!parsedId.success) return { ok: false, error: 'Invalid workspace ID' };

  const db = getDb();
  await db.delete(workspaces).where(eq(workspaces.id, parsedId.data));
  revalidatePath('/admin');
  return { ok: true };
}

export async function adminToggleUserSuspendedAction(input: {
  userId: string;
  suspend: boolean;
}): Promise<ActionResult> {
  const admin = await requireAdmin();
  const parsed = z.object({ userId: z.string().uuid(), suspend: z.boolean() }).safeParse(input);
  if (!parsed.success) return { ok: false, error: 'Invalid input' };

  if (parsed.data.userId === admin.id && parsed.data.suspend) {
    return { ok: false, error: 'You cannot suspend your own admin account.' };
  }

  const db = getDb();
  await db
    .update(users)
    .set({ deletedAt: parsed.data.suspend ? new Date() : null })
    .where(eq(users.id, parsed.data.userId));

  revalidatePath('/admin');
  return { ok: true };
}

export async function adminForceStopStreamAction(streamId: string): Promise<ActionResult> {
  await requireAdmin();
  const parsedId = z.string().uuid().safeParse(streamId);
  if (!parsedId.success) return { ok: false, error: 'Invalid stream ID' };

  const db = getDb();
  await db
    .update(streams)
    .set({ status: 'ending', failureReason: 'Stopped by administrator' })
    .where(and(eq(streams.id, parsedId.data), inArray(streams.status, ['starting', 'live'])));

  revalidatePath('/admin');
  revalidatePath('/streams');
  return { ok: true };
}

export async function adminCancelStreamAction(streamId: string): Promise<ActionResult> {
  await requireAdmin();
  const parsedId = z.string().uuid().safeParse(streamId);
  if (!parsedId.success) return { ok: false, error: 'Invalid stream ID' };

  const db = getDb();
  await db
    .update(streams)
    .set({ status: 'cancelled' })
    .where(and(eq(streams.id, parsedId.data), inArray(streams.status, ['draft', 'scheduled'])));

  revalidatePath('/admin');
  revalidatePath('/streams');
  return { ok: true };
}

export async function adminDeleteStreamAction(streamId: string): Promise<ActionResult> {
  await requireAdmin();
  const parsedId = z.string().uuid().safeParse(streamId);
  if (!parsedId.success) return { ok: false, error: 'Invalid stream ID' };

  const db = getDb();
  await db.delete(streams).where(eq(streams.id, parsedId.data));
  revalidatePath('/admin');
  revalidatePath('/streams');
  return { ok: true };
}

export async function adminUpdatePlanAction(
  input: z.infer<typeof updatePlanSchema>
): Promise<ActionResult> {
  await requireAdmin();
  const parsed = updatePlanSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid plan configuration' };
  }

  const db = getDb();
  await db
    .update(plans)
    .set({
      priceMonthCents: parsed.data.priceMonthCents,
      priceYearCents: parsed.data.priceYearCents,
      maxDestinations: parsed.data.maxDestinations,
      maxHeight: parsed.data.maxHeight,
      seats: parsed.data.seats,
      storageBytes: parsed.data.storageBytes,
      bandwidthBytesMonth: parsed.data.bandwidthBytesMonth,
      prerecordedMaxSeconds: parsed.data.prerecordedMaxSeconds,
      liveSessionMaxSeconds: parsed.data.liveSessionMaxSeconds,
      streamKeys: parsed.data.streamKeys,
      studioGuests: parsed.data.studioGuests,
      scheduledCap: parsed.data.scheduledCap,
      allowedIngest: parsed.data.allowedIngest,
    })
    .where(eq(plans.code, parsed.data.code));

  revalidatePath('/admin');
  return { ok: true };
}

export async function adminDisconnectDestinationAction(destinationId: string): Promise<ActionResult> {
  await requireAdmin();
  const parsedId = z.string().uuid().safeParse(destinationId);
  if (!parsedId.success) return { ok: false, error: 'Invalid destination ID' };

  const db = getDb();
  await db
    .update(destinations)
    .set({ status: 'disconnected' })
    .where(and(eq(destinations.id, parsedId.data), ne(destinations.status, 'disconnected')));

  revalidatePath('/admin');
  return { ok: true };
}

export async function adminDeleteMediaAction(mediaId: string): Promise<ActionResult> {
  await requireAdmin();
  const parsedId = z.string().uuid().safeParse(mediaId);
  if (!parsedId.success) return { ok: false, error: 'Invalid media ID' };

  const db = getDb();
  const [item] = await db
    .select()
    .from(mediaItems)
    .where(eq(mediaItems.id, parsedId.data))
    .limit(1);

  if (!item) return { ok: false, error: 'Media item not found' };

  try {
    await db.transaction(async (tx) => {
      await tx.delete(mediaItems).where(eq(mediaItems.id, item.id));
      await tx
        .update(workspaces)
        .set({
          storageUsedBytes: sql`greatest(0, ${workspaces.storageUsedBytes} - ${item.sizeBytes})`,
        })
        .where(eq(workspaces.id, item.workspaceId));
    });
    if (item.storageKey) {
      await deleteStoredObject(item.storageKey).catch(() => {});
    }
    revalidatePath('/admin');
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: 'Media is referenced by an existing stream playlist; delete that stream first.',
    };
  }
}

export async function adminBroadcastNotificationAction(
  input: z.infer<typeof broadcastNotificationSchema>
): Promise<ActionResult<{ sentCount: number }>> {
  await requireAdmin();
  const parsed = broadcastNotificationSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid notification' };
  }

  const db = getDb();
  const targetWorkspaces = parsed.data.workspaceId
    ? [{ id: parsed.data.workspaceId }]
    : await db.select({ id: workspaces.id }).from(workspaces);

  if (targetWorkspaces.length === 0) {
    return { ok: true, data: { sentCount: 0 } };
  }

  await db.insert(notifications).values(
    targetWorkspaces.map((w) => ({
      workspaceId: w.id,
      userId: null,
      kind: 'system_announcement',
      data: { title: parsed.data.title, message: parsed.data.message },
    }))
  );

  revalidatePath('/admin');
  return { ok: true, data: { sentCount: targetWorkspaces.length } };
}
