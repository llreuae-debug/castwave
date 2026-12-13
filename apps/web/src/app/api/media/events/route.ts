import { NextRequest, NextResponse } from 'next/server';
import { mediaEventPayloadSchema } from '@castwave/shared';
import { isValidMediaSecret, processMediaPathEvent } from '@/server/media-auth';

export async function POST(req: NextRequest) {
  const headerSecret = req.headers.get('x-media-secret');
  const querySecret = req.nextUrl.searchParams.get('secret');
  if (!isValidMediaSecret(headerSecret, querySecret)) {
    return NextResponse.json({ error: 'Invalid media secret' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const parsed = mediaEventPayloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid event payload' }, { status: 400 });
  }

  await processMediaPathEvent(parsed.data);
  return NextResponse.json({ ok: true });
}
