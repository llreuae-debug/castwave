import { eq } from 'drizzle-orm';
import { notFound } from 'next/navigation';
import { getDb, studioRooms } from '@castwave/db';
import { GuestJoinClient } from '@/components/guest-join-client';

export const dynamic = 'force-dynamic';

export default async function GuestJoinPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const db = getDb();

  const [room] = await db
    .select({ id: studioRooms.id, inviteToken: studioRooms.inviteToken })
    .from(studioRooms)
    .where(eq(studioRooms.inviteToken, token))
    .limit(1);

  if (!room) notFound();

  return <GuestJoinClient roomId={room.id} inviteToken={room.inviteToken} />;
}
