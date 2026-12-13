import { NextResponse } from 'next/server';
import { and, eq, inArray } from 'drizzle-orm';
import { streamKeys, streams } from '@castwave/db';
import { forWorkspace, getDb } from '@/server/db';

export async function GET() {
  try {
    const ctx = await forWorkspace('cohost');
    const db = getDb();

    const keys = await db
      .select({
        id: streamKeys.id,
        lastSeenAt: streamKeys.lastSeenAt,
      })
      .from(streamKeys)
      .where(eq(streamKeys.workspaceId, ctx.workspaceId));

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

    return NextResponse.json({
      keys: keys.map((k) => {
        const active = activeStreams.find((s) => s.streamKeyId === k.id) ?? null;
        return {
          id: k.id,
          receiving: k.lastSeenAt !== null,
          lastSeenAt: k.lastSeenAt ? k.lastSeenAt.toISOString() : null,
          activeStream: active
            ? {
                id: active.id,
                title: active.title,
                status: active.status,
                startedAt: active.startedAt ? active.startedAt.toISOString() : null,
                maxEndAt: active.maxEndAt ? active.maxEndAt.toISOString() : null,
              }
            : null,
        };
      }),
    });
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
}
