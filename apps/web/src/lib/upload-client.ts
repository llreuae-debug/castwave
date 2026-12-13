'use client';

import {
  completeUploadAction,
  createUploadAction,
  type MediaItemDTO,
} from '@/server/actions/media';

export interface UploadResult {
  ok: boolean;
  error?: string;
  code?: string;
  requiredPlan?: string;
  item?: MediaItemDTO;
}

export async function uploadVideoFile(
  file: File,
  onProgress?: (pct: number) => void
): Promise<UploadResult> {
  const init = await createUploadAction({
    filename: file.name,
    sizeBytes: file.size,
    mimeType: file.type || 'video/mp4',
    kind: 'video',
  });

  if (!init.ok || !init.data) {
    return {
      ok: false,
      error: init.error,
      code: init.code,
      requiredPlan: init.requiredPlan,
    };
  }

  const { mediaId, upload } = init.data;
  const completedParts: Array<{ partNumber: number; etag: string }> = [];

  for (let i = 0; i < upload.parts.length; i++) {
    const part = upload.parts[i]!;
    const start = (part.partNumber - 1) * upload.partSize;
    const end = Math.min(start + upload.partSize, file.size);
    const chunk = file.slice(start, end);

    const res = await fetch(part.url, {
      method: 'PUT',
      body: chunk,
      headers: {
        'Content-Type': file.type || 'application/octet-stream',
      },
    });

    if (!res.ok) {
      return { ok: false, error: `Upload failed on part ${part.partNumber}` };
    }

    const etag = res.headers.get('ETag') ?? `"part-${part.partNumber}"`;
    completedParts.push({ partNumber: part.partNumber, etag });
    onProgress?.(Math.round(((i + 1) / upload.parts.length) * 100));
  }

  const done = await completeUploadAction({
    mediaId,
    uploadId: upload.uploadId,
    parts: completedParts,
  });

  if (!done.ok || !done.data) {
    return { ok: false, error: done.error ?? 'Failed to complete upload' };
  }

  return { ok: true, item: done.data };
}
