import { notFound } from 'next/navigation';
import { getStreamAction } from '@/server/actions/streams';
import { StreamDetailClient } from '@/components/stream-detail-client';

export default async function StreamDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const stream = await getStreamAction(id);
  if (!stream) notFound();

  return <StreamDetailClient initial={stream} />;
}
