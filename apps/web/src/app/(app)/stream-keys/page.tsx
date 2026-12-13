import { listStreamKeysAction } from '@/server/actions/stream-keys';
import { listDestinationsAction } from '@/server/actions/destinations';
import { StreamKeysClient } from '@/components/stream-keys-client';

export default async function StreamKeysPage() {
  const [keysData, destData] = await Promise.all([
    listStreamKeysAction(),
    listDestinationsAction(),
  ]);

  return (
    <StreamKeysClient
      initialKeys={keysData.keys}
      serverUrls={keysData.serverUrls}
      destinations={destData.destinations}
      maxStreamKeys={keysData.maxStreamKeys}
      maxDestinations={destData.maxDestinations}
      allowedIngest={keysData.allowedIngest}
      liveSessionMaxSeconds={keysData.liveSessionMaxSeconds}
      maxHeight={keysData.maxHeight}
      planName={keysData.planName}
      workspaceId={keysData.workspaceId}
    />
  );
}
