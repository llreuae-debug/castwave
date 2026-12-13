import { listDestinationsAction } from '@/server/actions/destinations';
import { listMediaAction } from '@/server/actions/media';
import { forWorkspace } from '@/server/db';
import { PrerecordedWizard } from '@/components/prerecorded-wizard';

export default async function NewStreamPage() {
  const [ctx, mediaData, destData] = await Promise.all([
    forWorkspace('cohost'),
    listMediaAction(),
    listDestinationsAction(),
  ]);

  return (
    <PrerecordedWizard
      initialMedia={mediaData.items}
      destinations={destData.destinations}
      maxDestinations={destData.maxDestinations}
      maxHeight={ctx.plan.maxHeight}
      prerecordedMaxSeconds={ctx.plan.prerecordedMaxSeconds}
      planName={ctx.plan.name}
    />
  );
}
