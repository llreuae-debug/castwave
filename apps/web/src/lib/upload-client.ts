'use client';

import { put as putVercelBlob } from '@vercel/blob/client';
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

async function probeVideoInBrowser(
  file: File
): Promise<{ durationSeconds?: number; width?: number; height?: number }> {
  if (typeof document === 'undefined') return {};
  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.preload = 'metadata';
    const objUrl = URL.createObjectURL(file);
    const cleanup = () => {
      URL.revokeObjectURL(objUrl);
      video.removeAttribute('src');
    };
    const timer = setTimeout(() => {
      cleanup();
      resolve({});
    }, 4000);

    video.onloadedmetadata = () => {
      clearTimeout(timer);
      const durationSeconds =
        Number.isFinite(video.duration) && video.duration > 0 ? video.duration : undefined;
      const width = video.videoWidth > 0 ? video.videoWidth : undefined;
      const height = video.videoHeight > 0 ? video.videoHeight : undefined;
      cleanup();
      resolve({ durationSeconds, width, height });
    };
    video.onerror = () => {
      clearTimeout(timer);
      cleanup();
      resolve({});
    };
    video.src = objUrl;
  });
}

export async function uploadVideoFile(
  file: File,
  onProgress?: (pct: number) => void
): Promise<UploadResult> {
  const [init, probed] = await Promise.all([
    createUploadAction({
      filename: file.name,
      sizeBytes: file.size,
      mimeType: file.type || 'video/mp4',
      kind: 'video',
    }),
    probeVideoInBrowser(file),
  ]);

  if (!init.ok || !init.data) {
    return {
      ok: false,
      error: init.error,
      code: init.code,
      requiredPlan: init.requiredPlan,
    };
  }

  const { mediaId, storageKey, upload } = init.data;
  const completedParts: Array<{ partNumber: number; etag: string }> = [];

  if (upload.mode === 'vercel_blob' && upload.clientToken) {
    try {
      await putVercelBlob(upload.pathname ?? storageKey, file, {
        access: 'private',
        token: upload.clientToken,
        contentType: file.type || 'video/mp4',
        multipart: file.size > 5 * 1024 * 1024,
        onUploadProgress: (ev) => {
          onProgress?.(Math.min(99, Math.round(ev.percentage)));
        },
      });
      onProgress?.(100);
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Direct cloud upload failed',
      };
    }
  } else {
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
  }

  const done = await completeUploadAction({
    mediaId,
    uploadId: upload.uploadId,
    parts: completedParts,
    durationSeconds: probed.durationSeconds,
    width: probed.width,
    height: probed.height,
  });

  if (!done.ok || !done.data) {
    return { ok: false, error: done.error ?? 'Failed to complete upload' };
  }

  return { ok: true, item: done.data };
}
