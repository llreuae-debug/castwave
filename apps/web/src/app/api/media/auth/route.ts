import { NextRequest, NextResponse } from 'next/server';
import { mediaAuthPayloadSchema } from '@castwave/shared';
import { authorizeMediaPublish, isValidMediaSecret } from '@/server/media-auth';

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

  const parsed = mediaAuthPayloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid auth payload' }, { status: 400 });
  }

  const result = await authorizeMediaPublish({
    action: parsed.data.action,
    path: parsed.data.path,
    protocol: parsed.data.protocol,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.reason ?? 'Unauthorized' }, { status: result.status });
  }

  return NextResponse.json({ ok: true }, { status: 200 });
}
