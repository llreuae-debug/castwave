import { getTeamAction } from '@/server/actions/team';
import { TeamClient } from '@/components/team-client';

export const dynamic = 'force-dynamic';

export default async function TeamPage() {
  const data = await getTeamAction();
  return (
    <TeamClient
      initialMembers={data.members}
      initialInvites={data.invites}
      maxSeats={data.maxSeats}
      planName={data.planName}
    />
  );
}
