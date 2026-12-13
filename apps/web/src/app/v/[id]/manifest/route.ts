import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { and, eq, inArray } from 'drizzle-orm';
import { getDb, hostedVideos, memberships, offers, purchases } from '@castwave/db';
import { getOptionalUser } from '@/server/auth';
import {
  canWatchVideo,
  signAccessToken,
  verifyAccessToken,
} from '@/server/video-access';

export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return NextResponse.json({ error: 'Invalid video ID' }, { status: 400 });
  }

  const db = getDb();
  const [video] = await db
    .select()
    .from(hostedVideos)
    .where(eq(hostedVideos.id, id))
    .limit(1);

  if (!video) {
    return NextResponse.json({ error: 'Video not found' }, { status: 404 });
  }

  // Check if current logged-in user is a member of this workspace
  let isWorkspaceMember = false;
  try {
    const user = await getOptionalUser();
    if (user) {
      const [m] = await db
        .select({ id: memberships.id })
        .from(memberships)
        .where(and(eq(memberships.userId, user.id), eq(memberships.workspaceId, video.workspaceId)))
        .limit(1);
      isWorkspaceMember = Boolean(m);
    }
  } catch {
    // Unauthenticated viewer
  }

  const cookieStore = await cookies();
  const unlockCookie = cookieStore.get(`cw_vid_${video.id}`)?.value;
  const unlockPayload = verifyAccessToken(unlockCookie);
  const passwordUnlocked =
    unlockPayload?.kind === 'video_unlock' && unlockPayload.sub === video.id;

  const gateCookie = cookieStore.get(`cw_gate_${video.workspaceId}`)?.value;
  const gatePayload = verifyAccessToken(gateCookie);
  const emailGatePassed =
    gatePayload?.kind === 'email_gate' && gatePayload.sub === video.workspaceId;

  // Check if video has an active paid offer
  const activeOffers = await db
    .select({ id: offers.id })
    .from(offers)
    .where(and(eq(offers.videoId, video.id), eq(offers.active, true)));

  const requiresPurchase = activeOffers.length > 0;
  let hasActivePurchase = false;
  if (requiresPurchase && gatePayload?.viewerId) {
    const offerIds = activeOffers.map((o) => o.id);
    const [p] = await db
      .select({ id: purchases.id, accessUntil: purchases.accessUntil })
      .from(purchases)
      .where(
        and(
          eq(purchases.viewerId, gatePayload.viewerId),
          inArray(purchases.offerId, offerIds),
          inArray(purchases.status, ['paid', 'active'])
        )
      )
      .limit(1);
    if (p && (!p.accessUntil || p.accessUntil.getTime() > Date.now())) {
      hasActivePurchase = true;
    }
  }

  const access = canWatchVideo({
    visibility: video.visibility,
    publishAt: video.publishAt,
    passwordHash: video.passwordHash,
    emailGate: video.emailGate,
    isWorkspaceMember,
    passwordUnlocked,
    emailGatePassed,
    requiresPurchase,
    hasActivePurchase,
  });

  if (!access.allowed) {
    return NextResponse.json(
      {
        error: 'Access denied',
        reason: access.reason,
        workspaceId: video.workspaceId,
        title: video.title,
      },
      { status: 403 }
    );
  }

  // Mint short-lived (5 min) signed playback URL — never expose permanent R2 URLs
  const playToken = video.mediaId
    ? signAccessToken({
        kind: 'media_play',
        sub: video.mediaId,
        exp: Math.floor(Date.now() / 1000) + 300,
      })
    : null;

  const origin = new URL(request.url).origin;
  const playUrl = playToken ? `${origin}/api/media/play?token=${encodeURIComponent(playToken)}` : null;

  const url = new URL(request.url);
  if (url.searchParams.get('format') === 'json') {
    return NextResponse.json(
      {
        id: video.id,
        workspaceId: video.workspaceId,
        title: video.title,
        description: video.description,
        playUrl,
        hlsKey: video.hlsKey,
        cta: video.cta ?? [],
      },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  }

  // Standard HLS M3U8 manifest pointing to short-lived signed segment/source URL
  const m3u8 = [
    '#EXTM3U',
    '#EXT-X-VERSION:3',
    '#EXT-X-TARGETDURATION:10',
    '#EXT-X-MEDIA-SEQUENCE:0',
    ...(playUrl ? ['#EXTINF:10.0,', playUrl] : []),
    '#EXT-X-ENDLIST',
  ].join('\n');

  return new NextResponse(m3u8, {
    status: 200,
    headers: {
      'Content-Type': 'application/vnd.apple.mpegurl',
      'Cache-Control': 'private, no-store',
    },
  });
}
