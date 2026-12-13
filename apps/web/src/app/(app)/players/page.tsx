import { listPlayersAction } from '@/server/actions/players';
import { PlayersClient } from '@/components/players-client';

export const dynamic = 'force-dynamic';

export default async function PlayersPage() {
  const data = await listPlayersAction();
  const appUrl = process.env.APP_URL || 'http://localhost:3000';

  return (
    <PlayersClient
      initialPlayers={data.players}
      playersEnabled={data.playersEnabled}
      appUrl={appUrl}
    />
  );
}
