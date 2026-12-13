import { listMediaAction } from '@/server/actions/media';
import { ContentClient } from '@/components/content-client';

export default async function ContentPage() {
  const data = await listMediaAction();
  return (
    <ContentClient
      initialItems={data.items}
      initialUsedBytes={data.storageUsedBytes}
      storageLimitBytes={data.storageLimitBytes}
    />
  );
}
