import crypto from 'node:crypto';
import { and, eq, inArray } from 'drizzle-orm';
import {
  getDb,
  plans,
  streamKeys,
  streams,
  usagePeriods,
  workspaceAddons,
  workspaces,
} from '@castwave/db';
import {
  assertBandwidthAvailable,
  assertIngestProtocolAllowed,
  ForbiddenError,
  getEffectivePlan,
  PlanLimitError,
  type AddonKind,
  type PlanCode,
} from '@castwave/shared';

export function isValidMediaSecret(headerSecret: string | null, querySecret: string | null): boolean {
  const expected = process.env.MEDIA_SHARED_SECRET;
  if (!expected) return true;
  const provided = headerSecret || querySecret;
  if (!provided) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function authorizeMediaPublish(opts: {
  action: string;
  path: string;
  protocol: string;
}): Promise<{ ok: boolean; status: number; reason?: string }> {
  const cleanPath = opts.path.replace(/^\/+/, '');

  // Allow internal relay reads
  if (opts.action === 'read' || opts.action === 'playback') {
    return { ok: true, status: 200 };
  }

  if (opts.action !== 'publish') {
    return { ok: false, status: 401, reason: `Unsupported action: ${opts.action}` };
  }

  // Internal pre-recorded / studio publish paths from our own worker
  if (cleanPath.startsWith('s/')) {
    return { ok: true, status: 200 };
  }

  if (!cleanPath.startsWith('ingest/')) {
    return { ok: false, status: 401, reason: 'Unknown publish path' };
  }

  const rawKey = cleanPath.slice('ingest/'.length).trim();
  if (!rawKey) {
    return { ok: false, status: 401, reason: 'Missing stream key' };
  }

  const db = getDb();
  const [keyRow] = await db
    .select()
    .from(streamKeys)
    .where(eq(streamKeys.key, rawKey))
    .limit(1);

  if (!keyRow) {
    return { ok: false, status: 401, reason: 'Invalid stream key' };
  }

  const [ws] = await db
    .select()
    .from(workspaces)
    .where(eq(workspaces.id, keyRow.workspaceId))
    .limit(1);

  if (!ws) {
    return { ok: false, status: 401, reason: 'Workspace not found' };
  }

  const [planRow] = await db
    .select()
    .from(plans)
    .where(eq(plans.code, ws.planCode))
    .limit(1);

  if (!planRow) {
    return { ok: false, status: 500, reason: 'Plan missing' };
  }

  const addonRows = await db
    .select()
    .from(workspaceAddons)
    .where(eq(workspaceAddons.workspaceId, ws.id));

  const effectivePlan = getEffectivePlan(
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

  try {
    assertIngestProtocolAllowed(effectivePlan, opts.protocol);

    const periodStart = new Date();
    const monthStart = `${periodStart.getUTCFullYear()}-${String(
      periodStart.getUTCMonth() + 1
    ).padStart(2, '0')}-01`;

    const [usage] = await db
      .select({ egressBytes: usagePeriods.egressBytes })
      .from(usagePeriods)
      .where(and(eq(usagePeriods.workspaceId, ws.id), eq(usagePeriods.periodStart, monthStart)))
      .limit(1);

    assertBandwidthAvailable(effectivePlan, usage?.egressBytes ?? 0);
  } catch (err) {
    if (err instanceof PlanLimitError || err instanceof ForbiddenError) {
      return { ok: false, status: 401, reason: err.message };
    }
    throw err;
  }

  return { ok: true, status: 200 };
}

export async function processMediaPathEvent(opts: {
  path: string;
  event: 'ready' | 'not_ready';
}): Promise<void> {
  const cleanPath = opts.path.replace(/^\/+/, '');
  if (!cleanPath.startsWith('ingest/')) return;

  const rawKey = cleanPath.slice('ingest/'.length).trim();
  if (!rawKey) return;

  const db = getDb();
  const [keyRow] = await db
    .select()
    .from(streamKeys)
    .where(eq(streamKeys.key, rawKey))
    .limit(1);

  if (!keyRow) return;

  if (opts.event === 'ready') {
    await db
      .update(streamKeys)
      .set({ lastSeenAt: new Date() })
      .where(eq(streamKeys.id, keyRow.id));
  } else {
    await db
      .update(streamKeys)
      .set({ lastSeenAt: null })
      .where(eq(streamKeys.id, keyRow.id));

    await db
      .update(streams)
      .set({ status: 'ending' })
      .where(
        and(
          eq(streams.streamKeyId, keyRow.id),
          eq(streams.source, 'encoder'),
          inArray(streams.status, ['starting', 'live'])
        )
      );
  }
}
