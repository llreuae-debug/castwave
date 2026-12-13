import type { Metadata } from 'next';
import { listWatchPagesAction } from '@/server/actions/watch-pages';
import { listHostedVideosAction } from '@/server/actions/videos';
import { listCollectionsAction } from '@/server/actions/collections';
import { WatchPagesClient } from '@/components/watch-pages-client';

export const metadata: Metadata = {
  title: 'Watch Pages',
};

export default async function WatchPagesPage() {
  const [pages, videos, collections] = await Promise.all([
    listWatchPagesAction(),
    listHostedVideosAction(),
    listCollectionsAction(),
  ]);

  return (
    <WatchPagesClient initialPages={pages} videos={videos} collections={collections} />
  );
}
