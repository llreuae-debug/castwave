import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getHostedVideoAction } from '@/server/actions/videos';
import { VideoEditorClient } from '@/components/video-editor-client';

export const metadata: Metadata = {
  title: 'Edit Hosted Video',
};

export default async function VideoDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const video = await getHostedVideoAction(id);
  if (!video) notFound();
  return <VideoEditorClient video={video} />;
}
