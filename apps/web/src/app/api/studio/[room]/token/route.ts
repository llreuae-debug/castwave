import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { and, eq, or } from 'drizzle-orm';
import { getDb, plans, studioRooms, workspaces } from '@castwave/db';
import { forWorkspace } from '@/server/db';
import { countRoomGuests, mintLiveKitToken } from '@/server/livekit';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ room: string }> }
) {
  const { room: roomParam } = await context.params;
  const invite = req.nextUrl.searchParams.get('invite');
  const guestName = req.nextUrl.searchParams.get('name')?.trim() || 'Guest';

  const db = getDb();
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(roomParam);

  // Guest path (no account required, authenticated by invite_token)
  if (invite) {
    const [room] = await db
      .select()
      .from(studioRooms)
      .where(
        and(
          eq(studioRooms.inviteToken, invite),
          isUuid
            ? or(eq(studioRooms.id, roomParam), eq(studioRooms.slug, roomParam))
            : eq(studioRooms.slug, roomParam)
        )
      )
      .limit(1);

    if (!room) {
      return NextResponse.json({ error: 'Invalid or expired invite link' }, { status: 403 });
    }

    const [ws] = await db
      .select({ planCode: workspaces.planCode })
      .from(workspaces)
      .where(eq(workspaces.id, room.workspaceId))
      .limit(1);

    const [plan] = ws
      ? await db
          .select({ studioGuests: plans.studioGuests, name: plans.name })
          .from(plans)
          .where(eq(plans.code, ws.planCode))
          .limit(1)
      : [];

    const maxGuests = plan?.studioGuests ?? 4;
    const currentGuests = await countRoomGuests(room.livekitRoom);
    if (currentGuests >= maxGuests) {
      return NextResponse.json(
        { error: `Room is full (${maxGuests} guests max on ${plan?.name ?? 'Free'} plan).` },
        { status: 403 }
      );
    }

    const identity = `guest-${crypto.randomBytes(6).toString('hex')}`;
    const token = await mintLiveKitToken({
      roomName: room.livekitRoom,
      identity,
      name: guestName.slice(0, 60),
      role: 'guest',
    });

    return NextResponse.json({
      token,
      livekitUrl: process.env.LIVEKIT_URL ?? null,
      roomName: room.livekitRoom,
      role: 'guest',
      maxGuests,
    });
  }

  // Host / Cohost path
  let ctx;
  try {
    ctx = await forWorkspace('cohost');
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const [room] = await db
    .select()
    .from(studioRooms)
    .where(
      and(
        eq(studioRooms.workspaceId, ctx.workspaceId),
        isUuid
          ? or(eq(studioRooms.id, roomParam), eq(studioRooms.slug, roomParam))
          : eq(studioRooms.slug, roomParam)
      )
    )
    .limit(1);

  if (!room) {
    return NextResponse.json({ error: 'Studio room not found' }, { status: 404 });
  }

  const role = ctx.role === 'cohost' ? 'cohost' : 'host';
  const token = await mintLiveKitToken({
    roomName: room.livekitRoom,
    identity: ctx.user.id,
    name: ctx.user.name || ctx.user.email.split('@')[0] || 'Host',
    role,
  });

  return NextResponse.json({
    token,
    livekitUrl: process.env.LIVEKIT_URL ?? null,
    roomName: room.livekitRoom,
    role,
    maxGuests: ctx.plan.studioGuests,
  });
}
