import { and, eq, isNotNull } from 'drizzle-orm';
import { chatMessages, destinations, getDb, streamDestinations, streams } from '@castwave/db';
import { decrypt } from '@castwave/shared';

/**
 * Polls unified live viewer chat for active live streams (YouTube Live Chat)
 * and inserts messages with dedupe on `(stream_id, platform, external_id)`.
 */
export async function pollLiveChats(): Promise<void> {
  const db = getDb();

  const liveDests = await db
    .select({
      streamId: streams.id,
      platform: destinations.platform,
      broadcastId: streamDestinations.platformBroadcastId,
      accessTokenEnc: destinations.accessTokenEnc,
    })
    .from(streams)
    .innerJoin(streamDestinations, eq(streamDestinations.streamId, streams.id))
    .innerJoin(destinations, eq(streamDestinations.destinationId, destinations.id))
    .where(
      and(
        eq(streams.status, 'live'),
        eq(destinations.platform, 'youtube'),
        isNotNull(streamDestinations.platformBroadcastId),
        isNotNull(destinations.accessTokenEnc)
      )
    )
    .limit(20);

  for (const row of liveDests) {
    if (!row.broadcastId || !row.accessTokenEnc) continue;
    try {
      const accessToken = decrypt(row.accessTokenEnc);
      const bcRes = await fetch(
        `https://www.googleapis.com/youtube/v3/liveBroadcasts?part=snippet&id=${encodeURIComponent(
          row.broadcastId
        )}`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      if (!bcRes.ok) continue;
      const bcData = (await bcRes.json()) as {
        items?: Array<{ snippet?: { liveChatId?: string } }>;
      };
      const liveChatId = bcData.items?.[0]?.snippet?.liveChatId;
      if (!liveChatId) continue;

      const chatRes = await fetch(
        `https://www.googleapis.com/youtube/v3/liveChat/messages?liveChatId=${encodeURIComponent(
          liveChatId
        )}&part=snippet,authorDetails`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      if (!chatRes.ok) continue;
      const chatData = (await chatRes.json()) as {
        items?: Array<{
          id: string;
          snippet?: { displayMessage?: string; publishedAt?: string };
          authorDetails?: { displayName?: string; profileImageUrl?: string };
        }>;
      };

      for (const msg of chatData.items ?? []) {
        const body = msg.snippet?.displayMessage;
        if (!body) continue;
        await db
          .insert(chatMessages)
          .values({
            streamId: row.streamId,
            platform: 'youtube',
            externalId: msg.id,
            authorName: msg.authorDetails?.displayName || 'Viewer',
            authorAvatar: msg.authorDetails?.profileImageUrl ?? null,
            body,
            isPrivate: false,
            sentAt: msg.snippet?.publishedAt ? new Date(msg.snippet.publishedAt) : new Date(),
          })
          .onConflictDoNothing();
      }
    } catch {
      // ignore transient chat poll errors
    }
  }
}
