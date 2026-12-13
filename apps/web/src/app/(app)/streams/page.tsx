import { forWorkspace } from '@/server/db';
import { listStreamsAction } from '@/server/actions/streams';
import { StreamsListClient } from '@/components/streams-list-client';

export default async function StreamsPage() {
  const [ctx, upcoming, past] = await Promise.all([
    forWorkspace('cohost'),
    listStreamsAction('upcoming'),
    listStreamsAction('past'),
  ]);

  return (
    <StreamsListClient
      initialUpcoming={upcoming}
      initialPast={past}
      workspaceId={ctx.workspaceId}
    />
  );
}
