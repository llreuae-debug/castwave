import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { asc, eq } from 'drizzle-orm';
import { collectionItems, collections, getDb, hostedVideos } from '@castwave/db';
import { CollectionEmbedClient } from '@/components/collection-embed-client';

export const metadata: Metadata = {
  title: 'Castwave Collection',
  robots: { index: false, follow: false },
};

export default async function EmbedCollectionPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const db = getDb();
  const [col] = await db
    .select()
    .from(collections)
    .where(eq(collections.embedToken, token))
    .limit(1);

  if (!col) notFound();

  const items = await db
    .select({
      videoId: hostedVideos.id,
      title: hostedVideos.title,
      description: hostedVideos.description,
    })
    .from(collectionItems)
    .innerJoin(hostedVideos, eq(collectionItems.videoId, hostedVideos.id))
    .where(eq(collectionItems.collectionId, col.id))
    .orderBy(asc(collectionItems.position));

  return (
    <main className="min-h-screen bg-bg-deep p-4 text-foreground">
      <div className="mx-auto max-w-6xl">
        <CollectionEmbedClient name={col.name} layout={col.layout} items={items} />
      </div>
    </main>
  );
}
