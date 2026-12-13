import { z } from 'zod';

export const customRtmpSchema = z.object({
  displayName: z.string().trim().min(1, 'Name is required').max(80),
  rtmpUrl: z
    .string()
    .trim()
    .refine(
      (v) => v.startsWith('rtmp://') || v.startsWith('rtmps://'),
      'Server URL must start with rtmp:// or rtmps://'
    ),
  streamKey: z.string().trim().min(1, 'Stream key is required').max(512),
});

export const createUploadSchema = z.object({
  filename: z.string().trim().min(1).max(255),
  sizeBytes: z.number().int().positive().max(25_000_000_000),
  mimeType: z
    .string()
    .trim()
    .refine(
      (m) => m.startsWith('video/') || m === 'application/octet-stream',
      'Only video files are supported'
    ),
  kind: z.enum(['video', 'recording', 'image', 'audio', 'logo', 'background', 'captions']).default('video'),
});

export const completeUploadSchema = z.object({
  mediaId: z.string().uuid(),
  parts: z
    .array(
      z.object({
        partNumber: z.number().int().positive(),
        etag: z.string().min(1),
      })
    )
    .optional(),
});

export const createPrerecordedStreamSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(100),
  description: z.string().max(5000).optional().default(''),
  mediaId: z.string().uuid('Select a video'),
  destinationIds: z.array(z.string().uuid()).min(1, 'Select at least one destination'),
  scheduleMode: z.enum(['now', 'later']),
  scheduledAt: z.string().datetime().optional(),
  timezone: z.string().min(1).default('UTC'),
  quality: z.union([z.literal(720), z.literal(1080)]).default(720),
  privacy: z.enum(['public', 'unlisted', 'private']).default('unlisted'),
  deleteVodAfter: z.boolean().default(false),
  loop: z.boolean().default(false),
  repeat: z
    .object({
      everyN: z.number().int().min(1).max(365),
      unit: z.enum(['day', 'week']),
      occurrences: z.number().int().min(2).max(100),
    })
    .optional(),
});

export const updateStreamSchema = z.object({
  streamId: z.string().uuid(),
  title: z.string().trim().min(1).max(100).optional(),
  description: z.string().max(5000).optional(),
  scheduledAt: z.string().datetime().optional(),
  timezone: z.string().min(1).optional(),
});

export const createStreamKeySchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(60),
});

export const encoderGoLiveSchema = z.object({
  streamKeyId: z.string().uuid('Select a stream key'),
  title: z.string().trim().min(1, 'Title is required').max(100),
  description: z.string().max(5000).optional().default(''),
  destinationIds: z.array(z.string().uuid()).min(1, 'Select at least one destination'),
  quality: z.union([z.literal(720), z.literal(1080)]).default(720),
});

export const mediaAuthPayloadSchema = z.object({
  action: z.string(),
  path: z.string(),
  protocol: z.string().default('rtmp'),
  ip: z.string().optional(),
  user: z.string().optional(),
  password: z.string().optional(),
  id: z.string().optional(),
  query: z.string().optional(),
});

export const mediaEventPayloadSchema = z.object({
  path: z.string().min(1),
  event: z.enum(['ready', 'not_ready']),
});

export const instantSlugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9-]{3,40}$/, 'Slug must be 3–40 characters using lowercase letters, digits, or hyphens');

export const studioStagePatchSchema = z.object({
  roomId: z.string().uuid(),
  layout: z.enum(['solo', 'grid', 'sidebar', 'spotlight', 'pip']).optional(),
  frameShape: z.enum(['rect', 'rounded', 'circle']).optional(),
  orientation: z.enum(['landscape', 'portrait']).optional(),
  stage: z
    .object({
      activeBanner: z.string().max(500).nullable().optional(),
      activeTicker: z.string().max(500).nullable().optional(),
      showLogo: z.boolean().optional(),
      showNames: z.boolean().optional(),
    })
    .optional(),
});

export const studioGoLiveSchema = z
  .object({
    roomId: z.string().uuid(),
    title: z.string().trim().min(1, 'Title is required').max(100),
    destinationIds: z.array(z.string().uuid()).default([]),
    quality: z.union([z.literal(720), z.literal(1080)]).default(720),
    autoRecord: z.boolean().default(false),
    recordingOnly: z.boolean().default(false),
  })
  .refine((v) => v.recordingOnly || v.destinationIds.length > 0, {
    message: 'Select at least one destination or enable Recording-only mode',
  });


