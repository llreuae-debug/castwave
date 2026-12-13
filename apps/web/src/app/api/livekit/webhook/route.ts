import { NextRequest, NextResponse } from 'next/server';
import { WebhookReceiver } from 'livekit-server-sdk';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { getDb, streamDestinations, streams } from '@castwave/db';

export async function POST(req: NextRequest) {
  const apiKey = process.env.LIVEKIT_API_KEY;
  const apiSecret = process.env.LIVEKIT_API_SECRET;
  if (!apiKey || !apiSecret) {
    return NextResponse.json({ error: 'LiveKit is not configured' }, { status: 400 });
  }

  const authHeader = req.headers.get('authorization');
  const rawBody = await req.text();

  try {
    const receiver = new WebhookReceiver(apiKey, apiSecret);
    const event = await receiver.receive(rawBody, authHeader ?? undefined);

    if (event.event === 'egress_ended' && event.egressInfo?.egressId) {
      const db = getDb();
      const egressId = event.egressInfo.egressId;
      const [stream] = await db
        .select({ id: streams.id })
        .from(streams)
        .where(
          and(
            eq(streams.source, 'studio'),
            inArray(streams.status, ['starting', 'live', 'ending']),
            sql`${streams.options}->>'egress_id' = ${egressId}`
          )
        )
        .limit(1);

      if (stream) {
        await db
          .update(streams)
          .set({ status: 'ended', endedAt: new Date() })
          .where(eq(streams.id, stream.id));
        await db
          .update(streamDestinations)
          .set({ status: 'ended' })
          .where(eq(streamDestinations.streamId, stream.id));
      }
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Invalid LiveKit webhook' },
      { status: 400 }
    );
  }
}
