import { describe, expect, it, beforeAll, afterAll } from 'vitest';
import { eq } from 'drizzle-orm';
import { getDb, streamKeys, usagePeriods, users, workspaces } from '@castwave/db';
import { ensureUserProvisioned } from './auth';
import { authorizeMediaPublish, processMediaPathEvent } from './media-auth';

const hasDb = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDb)('MediaMTX auth and path events', () => {
  let userId = '';
  let workspaceId = '';
  let primaryKey = '';

  beforeAll(async () => {
    const email = `m2-test-${Date.now()}@example.com`;
    const u = await ensureUserProvisioned({ email, name: 'M2 Tester' });
    userId = u.id;
    workspaceId = u.defaultWorkspaceId!;

    const db = getDb();
    const [k] = await db
      .select()
      .from(streamKeys)
      .where(eq(streamKeys.workspaceId, workspaceId))
      .limit(1);
    primaryKey = k!.key;
  });

  afterAll(async () => {
    if (!workspaceId) return;
    const db = getDb();
    await db.delete(workspaces).where(eq(workspaces.id, workspaceId));
    await db.delete(users).where(eq(users.id, userId));
  });

  it('refuses unknown stream keys', async () => {
    const res = await authorizeMediaPublish({
      action: 'publish',
      path: 'ingest/nonexistent-key-000',
      protocol: 'rtmp',
    });
    expect(res.ok).toBe(false);
    expect(res.status).toBe(401);
  });

  it('allows RTMP on Free plan and refuses RTMPS, SRT, and WHIP', async () => {
    const okRtmp = await authorizeMediaPublish({
      action: 'publish',
      path: `ingest/${primaryKey}`,
      protocol: 'rtmp',
    });
    expect(okRtmp.ok).toBe(true);
    expect(okRtmp.status).toBe(200);

    for (const proto of ['rtmps', 'srt', 'webrtc']) {
      const denied = await authorizeMediaPublish({
        action: 'publish',
        path: `ingest/${primaryKey}`,
        protocol: proto,
      });
      expect(denied.ok).toBe(false);
      expect(denied.status).toBe(401);
    }
  });

  it('toggles last_seen_at on ready and not_ready events', async () => {
    const db = getDb();
    await processMediaPathEvent({ path: `ingest/${primaryKey}`, event: 'ready' });
    const [afterReady] = await db
      .select({ lastSeenAt: streamKeys.lastSeenAt })
      .from(streamKeys)
      .where(eq(streamKeys.key, primaryKey));
    expect(afterReady?.lastSeenAt).not.toBeNull();

    await processMediaPathEvent({ path: `ingest/${primaryKey}`, event: 'not_ready' });
    const [afterNotReady] = await db
      .select({ lastSeenAt: streamKeys.lastSeenAt })
      .from(streamKeys)
      .where(eq(streamKeys.key, primaryKey));
    expect(afterNotReady?.lastSeenAt).toBeNull();
  });

  it('refuses publish when workspace exceeds monthly bandwidth cap', async () => {
    const db = getDb();
    const now = new Date();
    const monthStart = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}-01`;

    await db.insert(usagePeriods).values({
      workspaceId,
      periodStart: monthStart,
      egressBytes: 200_000_000_000, // 200 GB > Free 100 GB cap
    });

    const denied = await authorizeMediaPublish({
      action: 'publish',
      path: `ingest/${primaryKey}`,
      protocol: 'rtmp',
    });
    expect(denied.ok).toBe(false);
    expect(denied.status).toBe(401);
  });
});
