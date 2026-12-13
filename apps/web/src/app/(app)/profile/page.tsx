import { getProfileAction } from '@/server/actions/profile';
import { ProfileClient } from '@/components/profile-client';

export const dynamic = 'force-dynamic';

export default async function ProfilePage() {
  const profile = await getProfileAction();
  return (
    <ProfileClient
      initialEmail={profile.email}
      initialName={profile.name}
      initialTheme={profile.theme}
    />
  );
}
