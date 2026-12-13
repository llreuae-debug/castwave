import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb, viewEvents } from '@castwave/db';

const heartbeatSchema = z.object({
  workspaceId: z.string().uuid(),
  videoId: z.string().uuid().optional().nullable(),
  streamId: z.string().uuid().optional().nullable(),
  sessionKey: z.string().min(8).max(80),
  secondsWatched: z.number().int().min(0).max(60).default(15),
  referrerHost: z.string().max(120).optional().nullable(),
});

// Simple per-session sliding-window rate limiter (max 1 heartbeat per 5s, 200 per hour)
const lastBeat = new Map<string, number>();

function detectDevice(ua: string): string {
  if (/ipad|tablet/i.test(ua)) return 'tablet';
  if (/mobile|iphone|android/i.test(ua)) return 'mobile';
  return 'desktop';
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const parsed = heartbeatSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid heartbeat payload' }, { status: 400 });
  }

  const data = parsed.data;
  const now = Date.now();
  const prev = lastBeat.get(data.sessionKey) ?? 0;
  if (now - prev < 4_000) {
    return NextResponse.json({ ok: true, throttled: true }, { status: 202 });
  }
  lastBeat.set(data.sessionKey, now);
  if (lastBeat.size > 10_000) {
    const cutoff = now - 60_000;
    for (const [k, ts] of lastBeat) {
      if (ts < cutoff) lastBeat.delete(k);
    }
  }

  const ua = request.headers.get('user-agent') || '';
  const device = detectDevice(ua);
  const country =
    request.headers.get('x-vercel-ip-country') ||
    request.headers.get('cf-ipcountry') ||
    null;

  const db = getDb();
  await db.insert(viewEvents).values({
    workspaceId: data.workspaceId,
    videoId: data.videoId ?? null,
    streamId: data.streamId ?? null,
    sessionKey: data.sessionKey,
    secondsWatched: data.secondsWatched,
    country,
    device,
    referrerHost: data.referrerHost ?? null,
  });

  return NextResponse.json({ ok: true });
}
