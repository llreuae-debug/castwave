import type { Metadata } from 'next';
import {
  listHostedVideosAction,
  listPublishableMediaAction,
} from '@/server/actions/videos';
import { VideosClient } from '@/components/videos-client';

export const metadata: Metadata = {
  title: 'Hosted Videos',
};

export default async function VideosPage() {
  const [videos, publishable] = await Promise.all([
    listHostedVideosAction(),
    listPublishableMediaAction(),
  ]);

  return <VideosClient initialVideos={videos} publishable={publishable} />;
}
