import type { Metadata } from 'next';
import { listCollectionsAction } from '@/server/actions/collections';
import { listHostedVideosAction } from '@/server/actions/videos';
import { CollectionsClient } from '@/components/collections-client';

export const metadata: Metadata = {
  title: 'Collections',
};

export default async function CollectionsPage() {
  const [collections, videos] = await Promise.all([
    listCollectionsAction(),
    listHostedVideosAction(),
  ]);

  return <CollectionsClient initialCollections={collections} videos={videos} />;
}
