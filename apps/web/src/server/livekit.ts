import crypto from 'node:crypto';
import {
  AccessToken,
  EgressClient,
  EncodedFileType,
  EncodingOptionsPreset,
  RoomServiceClient,
  StreamProtocol,
} from 'livekit-server-sdk';

export function isLiveKitConfigured(): boolean {
  return Boolean(
    process.env.LIVEKIT_URL && process.env.LIVEKIT_API_KEY && process.env.LIVEKIT_API_SECRET
  );
}

function getRenderSecret(): string {
  return (
    process.env.ENCRYPTION_KEY ||
    process.env.LIVEKIT_API_SECRET ||
    'castwave-render-dev-secret'
  );
}

export function signRenderToken(roomId: string): string {
  const payload = Buffer.from(
    JSON.stringify({ roomId, exp: Date.now() + 12 * 60 * 60_000 }),
    'utf8'
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', getRenderSecret()).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyRenderToken(token: string): { roomId: string } | null {
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;
  const expected = crypto
    .createHmac('sha256', getRenderSecret())
    .update(payload)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      roomId: string;
      exp: number;
    };
    if (Date.now() > parsed.exp) return null;
    return { roomId: parsed.roomId };
  } catch {
    return null;
  }
}

export async function mintLiveKitToken(opts: {
  roomName: string;
  identity: string;
  name: string;
  role: 'host' | 'cohost' | 'guest';
}): Promise<string> {
  const apiKey = process.env.LIVEKIT_API_KEY || 'dev-key';
  const apiSecret = process.env.LIVEKIT_API_SECRET || 'dev-secret-placeholder-32-chars-min';

  const at = new AccessToken(apiKey, apiSecret, {
    identity: opts.identity,
    name: opts.name,
    metadata: JSON.stringify({ role: opts.role }),
    ttl: '6h',
  });

  at.addGrant({
    roomJoin: true,
    room: opts.roomName,
    canPublish: true,
    canSubscribe: true,
    canPublishData: true,
    roomAdmin: opts.role === 'host' || opts.role === 'cohost',
  });

  return at.toJwt();
}

export async function countRoomGuests(livekitRoom: string): Promise<number> {
  if (!isLiveKitConfigured()) return 0;
  try {
    const svc = new RoomServiceClient(
      process.env.LIVEKIT_URL!,
      process.env.LIVEKIT_API_KEY!,
      process.env.LIVEKIT_API_SECRET!
    );
    const participants = await svc.listParticipants(livekitRoom);
    return participants.filter((p) => {
      try {
        const meta = JSON.parse(p.metadata || '{}') as { role?: string };
        return meta.role === 'guest';
      } catch {
        return false;
      }
    }).length;
  } catch {
    return 0;
  }
}

export async function startRoomCompositeEgress(opts: {
  livekitRoom: string;
  renderUrl: string;
  rtmpUrl?: string;
  recordStorageKey?: string;
  orientation: 'landscape' | 'portrait';
  quality: 720 | 1080;
}): Promise<{ egressId: string | null }> {
  if (!isLiveKitConfigured()) {
    return { egressId: null };
  }

  const client = new EgressClient(
    process.env.LIVEKIT_URL!,
    process.env.LIVEKIT_API_KEY!,
    process.env.LIVEKIT_API_SECRET!
  );

  const preset =
    opts.orientation === 'portrait'
      ? opts.quality === 1080
        ? EncodingOptionsPreset.PORTRAIT_H264_1080P_30
        : EncodingOptionsPreset.PORTRAIT_H264_720P_30
      : opts.quality === 1080
        ? EncodingOptionsPreset.H264_1080P_30
        : EncodingOptionsPreset.H264_720P_30;

  const outputs: Record<string, unknown> = {};

  if (opts.rtmpUrl) {
    outputs.stream = {
      protocol: StreamProtocol.RTMP,
      urls: [opts.rtmpUrl],
    };
  }

  if (
    opts.recordStorageKey &&
    process.env.R2_ACCOUNT_ID &&
    process.env.R2_ACCESS_KEY_ID &&
    process.env.R2_SECRET_ACCESS_KEY &&
    process.env.R2_BUCKET
  ) {
    outputs.file = {
      fileType: EncodedFileType.MP4,
      filepath: opts.recordStorageKey,
      output: {
        case: 's3',
        value: {
          accessKey: process.env.R2_ACCESS_KEY_ID,
          secret: process.env.R2_SECRET_ACCESS_KEY,
          bucket: process.env.R2_BUCKET,
          endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
          region: 'auto',
          forcePathStyle: true,
        },
      },
    };
  }

  const info = await client.startRoomCompositeEgress(
    opts.livekitRoom,
    outputs as Parameters<EgressClient['startRoomCompositeEgress']>[1],
    {
      customBaseUrl: opts.renderUrl,
      encodingOptions: preset,
    }
  );

  return { egressId: info.egressId };
}

export async function stopRoomEgress(egressId: string): Promise<void> {
  if (!isLiveKitConfigured() || !egressId) return;
  const client = new EgressClient(
    process.env.LIVEKIT_URL!,
    process.env.LIVEKIT_API_KEY!,
    process.env.LIVEKIT_API_SECRET!
  );
  await client.stopEgress(egressId).catch(() => {});
}
