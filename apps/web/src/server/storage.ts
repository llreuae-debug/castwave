import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { del, get, head } from '@vercel/blob';
import { generateClientTokenFromReadWriteToken } from '@vercel/blob/client';
import {
  S3Client,
  CreateMultipartUploadCommand,
  UploadPartCommand,
  CompleteMultipartUploadCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

const PART_SIZE = 10 * 1024 * 1024; // 10 MB parts
const LOCAL_UPLOAD_ROOT = process.env.VERCEL
  ? path.join(os.tmpdir(), 'castwave-uploads')
  : path.resolve(process.cwd(), '../../.uploads');

export function isR2Configured(): boolean {
  return Boolean(
    process.env.R2_ACCOUNT_ID &&
      process.env.R2_ACCESS_KEY_ID &&
      process.env.R2_SECRET_ACCESS_KEY &&
      process.env.R2_BUCKET
  );
}

export function isVercelBlobConfigured(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

function getS3Client(): S3Client {
  return new S3Client({
    region: 'auto',
    endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID!,
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
    },
  });
}

export interface MultipartInitResult {
  mode: 'r2' | 'vercel_blob' | 'local';
  uploadId: string;
  partSize: number;
  parts: Array<{ partNumber: number; url: string }>;
  clientToken?: string;
  pathname?: string;
}

export async function initMultipartUpload(opts: {
  storageKey: string;
  mimeType: string;
  sizeBytes: number;
}): Promise<MultipartInitResult> {
  const partCount = Math.max(1, Math.ceil(opts.sizeBytes / PART_SIZE));

  if (isR2Configured()) {
    const s3 = getS3Client();
    const bucket = process.env.R2_BUCKET!;
    const created = await s3.send(
      new CreateMultipartUploadCommand({
        Bucket: bucket,
        Key: opts.storageKey,
        ContentType: opts.mimeType,
      })
    );
    const uploadId = created.UploadId!;
    const parts: Array<{ partNumber: number; url: string }> = [];
    for (let p = 1; p <= partCount; p++) {
      const url = await getSignedUrl(
        s3,
        new UploadPartCommand({
          Bucket: bucket,
          Key: opts.storageKey,
          UploadId: uploadId,
          PartNumber: p,
        }),
        { expiresIn: 3600 }
      );
      parts.push({ partNumber: p, url });
    }
    return { mode: 'r2', uploadId, partSize: PART_SIZE, parts };
  }

  if (isVercelBlobConfigured()) {
    const clientToken = await generateClientTokenFromReadWriteToken({
      pathname: opts.storageKey,
      allowedContentTypes: [opts.mimeType || 'video/*', 'application/octet-stream'],
      maximumSizeInBytes: Math.max(opts.sizeBytes + 65_536, 1024 * 1024),
      addRandomSuffix: false,
      allowOverwrite: true,
    });
    return {
      mode: 'vercel_blob',
      uploadId: 'vercel_blob',
      partSize: Math.max(opts.sizeBytes, 1),
      parts: [],
      clientToken,
      pathname: opts.storageKey,
    };
  }

  // Local dev storage fallback
  const targetDir = path.dirname(path.join(LOCAL_UPLOAD_ROOT, opts.storageKey));
  await fs.mkdir(targetDir, { recursive: true });
  const parts: Array<{ partNumber: number; url: string }> = [];
  for (let p = 1; p <= partCount; p++) {
    parts.push({
      partNumber: p,
      url: `/api/uploads/local/${opts.storageKey}?partNumber=${p}`,
    });
  }
  return { mode: 'local', uploadId: 'local', partSize: PART_SIZE, parts };
}

export async function completeMultipartUpload(opts: {
  storageKey: string;
  uploadId: string;
  parts: Array<{ partNumber: number; etag: string }>;
}): Promise<void> {
  if (isR2Configured() && opts.uploadId !== 'local' && opts.uploadId !== 'vercel_blob') {
    const s3 = getS3Client();
    await s3.send(
      new CompleteMultipartUploadCommand({
        Bucket: process.env.R2_BUCKET!,
        Key: opts.storageKey,
        UploadId: opts.uploadId,
        MultipartUpload: {
          Parts: opts.parts.map((p) => ({
            PartNumber: p.partNumber,
            ETag: p.etag,
          })),
        },
      })
    );
    return;
  }

  if (isVercelBlobConfigured() && opts.uploadId === 'vercel_blob') {
    await head(opts.storageKey);
    return;
  }

  // Local mode: assemble parts if they were uploaded as .partN
  const baseFile = path.join(LOCAL_UPLOAD_ROOT, opts.storageKey);
  const partFiles = opts.parts
    .slice()
    .sort((a, b) => a.partNumber - b.partNumber)
    .map((p) => `${baseFile}.part${p.partNumber}`);

  const chunks: Buffer[] = [];
  for (const pf of partFiles) {
    try {
      chunks.push(await fs.readFile(pf));
      await fs.unlink(pf);
    } catch {
      // Single-part direct write may already be at baseFile
    }
  }
  if (chunks.length > 0) {
    await fs.writeFile(baseFile, Buffer.concat(chunks));
  }
}

export async function getVercelBlobReadResult(storageKey: string, range?: string | null) {
  if (!isVercelBlobConfigured()) return null;
  return get(storageKey, {
    access: 'private',
    headers: range ? { Range: range } : undefined,
  });
}

export async function getSignedReadUrl(storageKey: string): Promise<string> {
  if (isR2Configured()) {
    const s3 = getS3Client();
    return getSignedUrl(
      s3,
      new GetObjectCommand({
        Bucket: process.env.R2_BUCKET!,
        Key: storageKey,
      }),
      { expiresIn: 3600 }
    );
  }
  const appUrl = process.env.APP_URL || 'http://localhost:3000';
  return `${appUrl}/api/uploads/local/${storageKey}`;
}

export async function deleteStoredObject(storageKey: string): Promise<void> {
  if (isR2Configured()) {
    const s3 = getS3Client();
    await s3.send(
      new DeleteObjectCommand({
        Bucket: process.env.R2_BUCKET!,
        Key: storageKey,
      })
    );
    return;
  }
  if (isVercelBlobConfigured()) {
    await del(storageKey);
    return;
  }
  const baseFile = path.join(LOCAL_UPLOAD_ROOT, storageKey);
  await fs.rm(baseFile, { force: true });
}

export function getLocalUploadPath(storageKey: string): string {
  return path.join(LOCAL_UPLOAD_ROOT, storageKey);
}
