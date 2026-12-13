import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { Readable } from 'node:stream';
import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb, mediaItems } from '@castwave/db';
import { getSignedReadUrl, isR2Configured } from '@/server/storage';
import { verifyAccessToken } from '@/server/video-access';

export const dynamic = 'force-dynamic';

const LOCAL_UPLOAD_ROOT = path.resolve(process.cwd(), '../../.uploads');

export async function GET(request: Request) {
  const url = new URL(request.url);
  const token = url.searchParams.get('token');
  const payload = verifyAccessToken(token);

  if (!payload || payload.kind !== 'media_play') {
    return NextResponse.json({ error: 'Invalid or expired playback token' }, { status: 403 });
  }

  const db = getDb();
  const [item] = await db
    .select({
      id: mediaItems.id,
      storageKey: mediaItems.storageKey,
      mimeType: mediaItems.mimeType,
    })
    .from(mediaItems)
    .where(eq(mediaItems.id, payload.sub))
    .limit(1);

  if (!item || !item.storageKey) {
    return NextResponse.json({ error: 'Media file not found' }, { status: 404 });
  }

  if (isR2Configured()) {
    const signed = await getSignedReadUrl(item.storageKey);
    if (signed) {
      return NextResponse.redirect(signed, 302);
    }
  }

  const filePath = path.join(LOCAL_UPLOAD_ROOT, item.storageKey);
  let stat: fs.Stats;
  try {
    stat = await fsp.stat(filePath);
  } catch {
    return NextResponse.json({ error: 'Local media file missing' }, { status: 404 });
  }

  const fileSize = stat.size;
  const contentType = item.mimeType || 'video/mp4';
  const range = request.headers.get('range');

  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (match) {
      const start = match[1] ? Number.parseInt(match[1], 10) : 0;
      const end = match[2] ? Math.min(Number.parseInt(match[2], 10), fileSize - 1) : fileSize - 1;
      if (start < fileSize && start <= end) {
        const chunkSize = end - start + 1;
        const stream = fs.createReadStream(filePath, { start, end });
        return new NextResponse(Readable.toWeb(stream) as ReadableStream, {
          status: 206,
          headers: {
            'Content-Range': `bytes ${start}-${end}/${fileSize}`,
            'Accept-Ranges': 'bytes',
            'Content-Length': String(chunkSize),
            'Content-Type': contentType,
            'Cache-Control': 'private, no-store',
          },
        });
      }
    }
  }

  const stream = fs.createReadStream(filePath);
  return new NextResponse(Readable.toWeb(stream) as ReadableStream, {
    status: 200,
    headers: {
      'Accept-Ranges': 'bytes',
      'Content-Length': String(fileSize),
      'Content-Type': contentType,
      'Cache-Control': 'private, no-store',
    },
  });
}
