import { getStudioOverviewAction } from '@/server/actions/studio';
import { StudioHubClient } from '@/components/studio-hub-client';

export const dynamic = 'force-dynamic';

export default async function StudioHubPage() {
  const data = await getStudioOverviewAction();
  const appUrl = process.env.APP_URL || 'http://localhost:3000';

  return (
    <StudioHubClient
      instantRoom={data.instantRoom}
      recentRooms={data.recentRooms}
      maxGuests={data.maxGuests}
      planName={data.planName}
      appUrl={appUrl}
    />
  );
}
