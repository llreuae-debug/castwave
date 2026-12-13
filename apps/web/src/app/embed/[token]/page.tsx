import { and, eq } from 'drizzle-orm';
import { notFound } from 'next/navigation';
import { getDb, streamDestinations, streamPlayers, streams } from '@castwave/db';
import { PublicEmbedClient } from '@/components/public-embed-client';

export const dynamic = 'force-dynamic';

export default async function PublicEmbedPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const db = getDb();

  const [player] = await db
    .select()
    .from(streamPlayers)
    .where(eq(streamPlayers.embedToken, token))
    .limit(1);

  if (!player) notFound();

  const [live] = await db
    .select({
      id: streams.id,
      title: streams.title,
      ingestPath: streams.ingestPath,
    })
    .from(streams)
    .innerJoin(streamDestinations, eq(streamDestinations.streamId, streams.id))
    .where(and(eq(streamDestinations.playerId, player.id), eq(streams.status, 'live')))
    .limit(1);

  const host = process.env.MEDIA_PUBLIC_HOST || 'localhost';
  const liveHlsUrl =
    live?.ingestPath ? `http://${host}:8888/${live.ingestPath}/index.m3u8` : null;
  const opts = (player.options ?? {}) as { style?: 'dark' | 'light' };

  return (
    <PublicEmbedClient
      embedToken={player.embedToken}
      name={player.name}
      style={opts.style ?? 'dark'}
      hasPassword={Boolean(player.passwordHash)}
      chatEnabled={player.chatEnabled}
      liveHlsUrl={liveHlsUrl}
      liveTitle={live?.title ?? null}
    />
  );
}
