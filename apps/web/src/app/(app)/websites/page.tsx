import { listWebsitesAction } from '@/server/actions/websites';
import { WebsitesClient } from '@/components/websites-client';

export const dynamic = 'force-dynamic';

export default async function WebsitesPage() {
  const data = await listWebsitesAction();
  const appUrl = process.env.APP_URL || 'http://localhost:3000';

  return (
    <WebsitesClient
      initialWebsites={data.websites}
      players={data.players}
      websitesEnabled={data.websitesEnabled}
      appUrl={appUrl}
    />
  );
}
