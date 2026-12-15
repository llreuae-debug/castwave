import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { Readable } from 'node:stream';
import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb, mediaItems } from '@castwave/db';
import {
  getLocalUploadPath,
  getSignedReadUrl,
  getVercelBlobReadResult,
  isR2Configured,
  isVercelBlobConfigured,
} from '@/server/storage';
import { verifyAccessToken } from '@/server/video-access';

export const dynamic = 'force-dynamic';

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

  const contentType = item.mimeType || 'video/mp4';
  const range = request.headers.get('range');

  if (isVercelBlobConfigured()) {
    const blobRes = await getVercelBlobReadResult(item.storageKey, range);
    if (blobRes && blobRes.stream) {
      const headers = new Headers();
      headers.set('Content-Type', blobRes.blob.contentType || contentType);
      headers.set('Accept-Ranges', 'bytes');
      headers.set('Cache-Control', 'private, no-store');
      const len = blobRes.headers.get('content-length');
      const cr = blobRes.headers.get('content-range');
      if (len) headers.set('Content-Length', len);
      if (cr) headers.set('Content-Range', cr);
      return new NextResponse(blobRes.stream, {
        status: cr ? 206 : 200,
        headers,
      });
    }
  }

  const filePath = getLocalUploadPath(item.storageKey);
  let stat: fs.Stats;
  try {
    stat = await fsp.stat(filePath);
  } catch {
    return NextResponse.json({ error: 'Media file missing' }, { status: 404 });
  }

  const fileSize = stat.size;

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
