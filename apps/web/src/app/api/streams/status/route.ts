import { NextRequest, NextResponse } from 'next/server';
import { and, eq, inArray } from 'drizzle-orm';
import { streams } from '@castwave/db';
import { forWorkspace, getDb } from '@/server/db';

export async function GET(req: NextRequest) {
  try {
    const ctx = await forWorkspace('cohost');
    const idsParam = req.nextUrl.searchParams.get('ids');
    const ids = idsParam ? idsParam.split(',').filter(Boolean) : [];
    if (ids.length === 0) {
      return NextResponse.json({ streams: [] });
    }

    const db = getDb();
    const rows = await db
      .select({
        id: streams.id,
        status: streams.status,
        startedAt: streams.startedAt,
        endedAt: streams.endedAt,
        failureReason: streams.failureReason,
      })
      .from(streams)
      .where(and(eq(streams.workspaceId, ctx.workspaceId), inArray(streams.id, ids)));

    return NextResponse.json({
      streams: rows.map((r) => ({
        id: r.id,
        status: r.status,
        startedAt: r.startedAt ? r.startedAt.toISOString() : null,
        endedAt: r.endedAt ? r.endedAt.toISOString() : null,
        failureReason: r.failureReason,
      })),
    });
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
}
