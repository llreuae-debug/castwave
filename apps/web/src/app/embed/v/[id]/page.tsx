import type { Metadata } from 'next';
import { HostedVideoPlayer } from '@/components/hosted-video-player';

export const metadata: Metadata = {
  title: 'Castwave Video Player',
  robots: { index: false, follow: false },
};

export default async function EmbedVideoPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <main className="flex min-h-screen w-full items-center justify-center bg-black p-2">
      <div className="w-full max-w-5xl">
        <HostedVideoPlayer videoId={id} autoFocusGate />
      </div>
    </main>
  );
}
