import { notFound } from 'next/navigation';
import { getStudioRoomAction } from '@/server/actions/studio';
import { listDestinationsAction } from '@/server/actions/destinations';
import { listProductsAction } from '@/server/actions/studio-pro';
import { StudioRoomClient } from '@/components/studio-room-client';

export const dynamic = 'force-dynamic';

export default async function StudioRoomPage({
  params,
}: {
  params: Promise<{ room: string }>;
}) {
  const { room: roomParam } = await params;
  const [roomData, destData, proData] = await Promise.all([
    getStudioRoomAction(roomParam),
    listDestinationsAction(),
    listProductsAction(),
  ]);

  if (!roomData) notFound();

  const appUrl = process.env.APP_URL || 'http://localhost:3000';

  return (
    <StudioRoomClient
      room={roomData.room}
      destinations={destData.destinations}
      maxGuests={roomData.maxGuests}
      maxDestinations={roomData.maxDestinations}
      maxHeight={roomData.maxHeight}
      planName={roomData.planName}
      initialUserName={roomData.userName}
      initialActiveStream={roomData.activeStream}
      initialProducts={proData.products}
      liveSalesEnabled={proData.liveSalesEnabled}
      teleprompterEnabled={proData.teleprompterEnabled}
      appUrl={appUrl}
    />
  );
}
