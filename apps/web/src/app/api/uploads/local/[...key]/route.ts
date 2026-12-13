import fs from 'node:fs/promises';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import { getLocalUploadPath } from '@/server/storage';

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ key: string[] }> }
) {
  const { key } = await context.params;
  const storageKey = key.join('/');
  if (storageKey.includes('..')) {
    return NextResponse.json({ error: 'Invalid key' }, { status: 400 });
  }

  const partNumber = req.nextUrl.searchParams.get('partNumber');
  const destPath = getLocalUploadPath(storageKey);
  await fs.mkdir(path.dirname(destPath), { recursive: true });

  const body = Buffer.from(await req.arrayBuffer());
  const target = partNumber ? `${destPath}.part${partNumber}` : destPath;
  await fs.writeFile(target, body);

  return new NextResponse(null, {
    status: 200,
    headers: {
      ETag: `"local-${partNumber ?? '1'}-${body.length}"`,
    },
  });
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ key: string[] }> }
) {
  const { key } = await context.params;
  const storageKey = key.join('/');
  if (storageKey.includes('..')) {
    return NextResponse.json({ error: 'Invalid key' }, { status: 400 });
  }

  const destPath = getLocalUploadPath(storageKey);
  try {
    const data = await fs.readFile(destPath);
    return new NextResponse(data, {
      status: 200,
      headers: {
        'Content-Type': 'video/mp4',
        'Content-Length': String(data.length),
      },
    });
  } catch {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }
}
