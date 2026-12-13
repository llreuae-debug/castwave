import { listDestinationsAction } from '@/server/actions/destinations';
import { DestinationsClient } from '@/components/destinations-client';

export default async function DestinationsPage() {
  const data = await listDestinationsAction();
  return (
    <DestinationsClient
      initialDestinations={data.destinations}
      maxDestinations={data.maxDestinations}
      planName={data.planName}
    />
  );
}
