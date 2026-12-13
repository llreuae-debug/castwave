import path from 'node:path';
import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

const LOCAL_UPLOAD_ROOT = path.resolve(process.cwd(), '../../.uploads');

export function isR2Configured(): boolean {
  return Boolean(
    process.env.R2_ACCOUNT_ID &&
      process.env.R2_ACCESS_KEY_ID &&
      process.env.R2_SECRET_ACCESS_KEY &&
      process.env.R2_BUCKET
  );
}

export async function getReadableMediaSource(storageKey: string): Promise<string> {
  if (isR2Configured()) {
    const s3 = new S3Client({
      region: 'auto',
      endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: process.env.R2_ACCESS_KEY_ID!,
        secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
      },
    });
    return getSignedUrl(
      s3,
      new GetObjectCommand({
        Bucket: process.env.R2_BUCKET!,
        Key: storageKey,
      }),
      { expiresIn: 7200 }
    );
  }

  return path.join(LOCAL_UPLOAD_ROOT, storageKey);
}
