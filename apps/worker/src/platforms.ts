import { and, eq, isNotNull, lte } from 'drizzle-orm';
import {
  destinations,
  getDb,
  notifications,
  streamDestinations,
  streams,
  users,
  workspaces,
} from '@castwave/db';
import {
  decrypt,
  encrypt,
  endFacebookLive,
  endYouTubeBroadcast,
  PlatformAuthError,
  prepareFacebookLive,
  prepareTwitchStream,
  prepareYouTubeBroadcast,
  refreshTwitchToken,
  refreshYouTubeToken,
  sendEmail,
} from '@castwave/shared';

export async function markDestinationExpired(destinationId: string, reason: string): Promise<void> {
  const db = getDb();
  const [dest] = await db
    .update(destinations)
    .set({ status: 'expired', lastError: reason })
    .where(eq(destinations.id, destinationId))
    .returning();

  if (!dest) return;

  await db.insert(notifications).values({
    workspaceId: dest.workspaceId,
    userId: null,
    kind: 'destination_expired',
    data: {
      destinationId: dest.id,
      displayName: dest.displayName,
      platform: dest.platform,
      reason,
    },
  });

  const [ws] = await db
    .select({ ownerId: workspaces.ownerId, name: workspaces.name })
    .from(workspaces)
    .where(eq(workspaces.id, dest.workspaceId))
    .limit(1);

  if (ws) {
    const [owner] = await db
      .select({ email: users.email })
      .from(users)
      .where(eq(users.id, ws.ownerId))
      .limit(1);

    if (owner?.email) {
      await sendEmail({
        to: owner.email,
        subject: `Reconnect ${dest.displayName} on Castwave`,
        html: `<p>Your ${dest.platform} destination <strong>${dest.displayName}</strong> expired (${reason}).</p><p>Sign in to Castwave and reconnect it under Social Platforms before your next broadcast.</p>`,
      });
    }
  }
}

export async function ensureFreshAccessToken(dest: {
  id: string;
  platform: string;
  accessTokenEnc: Buffer | null;
  refreshTokenEnc: Buffer | null;
  tokenExpiresAt: Date | null;
}): Promise<string> {
  if (!dest.accessTokenEnc) {
    throw new PlatformAuthError('No access token stored for destination');
  }

  const expiringSoon =
    dest.tokenExpiresAt !== null && dest.tokenExpiresAt.getTime() <= Date.now() + 5 * 60_000;

  if (!expiringSoon) {
    return decrypt(dest.accessTokenEnc);
  }

  if (!dest.refreshTokenEnc) {
    await markDestinationExpired(dest.id, 'Access token expired and no refresh token available');
    throw new PlatformAuthError('Access token expired');
  }

  const refreshToken = decrypt(dest.refreshTokenEnc);
  const db = getDb();

  try {
    if (dest.platform === 'youtube') {
      const refreshed = await refreshYouTubeToken({
        refreshToken,
        clientId: process.env.GOOGLE_CLIENT_ID ?? '',
        clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? '',
      });
      await db
        .update(destinations)
        .set({
          accessTokenEnc: encrypt(refreshed.accessToken),
          tokenExpiresAt: refreshed.expiresAt,
          status: 'connected',
          lastError: null,
        })
        .where(eq(destinations.id, dest.id));
      return refreshed.accessToken;
    }

    if (dest.platform === 'twitch') {
      const refreshed = await refreshTwitchToken({
        refreshToken,
        clientId: process.env.TWITCH_CLIENT_ID ?? '',
        clientSecret: process.env.TWITCH_CLIENT_SECRET ?? '',
      });
      await db
        .update(destinations)
        .set({
          accessTokenEnc: encrypt(refreshed.accessToken),
          refreshTokenEnc: refreshed.refreshToken ? encrypt(refreshed.refreshToken) : dest.refreshTokenEnc,
          tokenExpiresAt: refreshed.expiresAt,
          status: 'connected',
          lastError: null,
        })
        .where(eq(destinations.id, dest.id));
      return refreshed.accessToken;
    }

    return decrypt(dest.accessTokenEnc);
  } catch (err) {
    const reason = err instanceof Error ? err.message : 'Token refresh failed';
    await markDestinationExpired(dest.id, reason);
    throw err;
  }
}

export async function prepareStreamDestinations(streamId: string): Promise<void> {
  const db = getDb();
  const [stream] = await db
    .select()
    .from(streams)
    .where(eq(streams.id, streamId))
    .limit(1);

  if (!stream) return;

  const rows = await db
    .select({
      sdId: streamDestinations.id,
      privacy: streamDestinations.privacy,
      titleOverride: streamDestinations.titleOverride,
      destId: destinations.id,
      platform: destinations.platform,
      externalId: destinations.externalId,
      displayName: destinations.displayName,
      rtmpUrl: destinations.rtmpUrl,
      streamKeyEnc: destinations.streamKeyEnc,
      accessTokenEnc: destinations.accessTokenEnc,
      refreshTokenEnc: destinations.refreshTokenEnc,
      tokenExpiresAt: destinations.tokenExpiresAt,
      destStatus: destinations.status,
    })
    .from(streamDestinations)
    .innerJoin(destinations, eq(streamDestinations.destinationId, destinations.id))
    .where(eq(streamDestinations.streamId, streamId));

  for (const row of rows) {
    await db
      .update(streamDestinations)
      .set({ status: 'preparing', error: null })
      .where(eq(streamDestinations.id, row.sdId));

    try {
      if (row.destStatus === 'expired') {
        throw new PlatformAuthError('Destination token has expired; please reconnect.');
      }

      if (row.platform === 'custom_rtmp') {
        if (!row.rtmpUrl || !row.streamKeyEnc) {
          throw new Error('Missing RTMP URL or stream key');
        }
        const key = decrypt(row.streamKeyEnc);
        const base = row.rtmpUrl.replace(/\/+$/, '');
        await db
          .update(streamDestinations)
          .set({
            status: 'ready',
            platformStreamUrl: `${base}/${key}`,
          })
          .where(eq(streamDestinations.id, row.sdId));
        continue;
      }

      const accessToken = await ensureFreshAccessToken({
        id: row.destId,
        platform: row.platform,
        accessTokenEnc: row.accessTokenEnc,
        refreshTokenEnc: row.refreshTokenEnc,
        tokenExpiresAt: row.tokenExpiresAt,
      });

      const title = row.titleOverride || stream.title;
      const privacy = (row.privacy as 'public' | 'unlisted' | 'private' | null) ?? 'unlisted';

      if (row.platform === 'youtube') {
        const prepared = await prepareYouTubeBroadcast({
          accessToken,
          title,
          description: stream.description,
          scheduledAt: stream.scheduledAt ?? new Date(),
          privacy,
          resolution: stream.quality === 1080 ? '1080p' : '720p',
        });
        await db
          .update(streamDestinations)
          .set({
            status: 'ready',
            platformBroadcastId: prepared.broadcastId,
            platformStreamUrl: prepared.rtmpUrl,
            watchUrl: prepared.watchUrl,
          })
          .where(eq(streamDestinations.id, row.sdId));
      } else if (row.platform === 'facebook') {
        if (!row.externalId) throw new Error('Missing Facebook Page ID');
        const prepared = await prepareFacebookLive({
          accessToken,
          pageId: row.externalId,
          title,
          description: stream.description,
        });
        await db
          .update(streamDestinations)
          .set({
            status: 'ready',
            platformBroadcastId: prepared.broadcastId,
            platformStreamUrl: prepared.rtmpUrl,
            watchUrl: prepared.watchUrl,
          })
          .where(eq(streamDestinations.id, row.sdId));
      } else if (row.platform === 'twitch') {
        if (!row.externalId) throw new Error('Missing Twitch broadcaster ID');
        const prepared = await prepareTwitchStream({
          accessToken,
          clientId: process.env.TWITCH_CLIENT_ID ?? '',
          broadcasterId: row.externalId,
          title,
          channelName: row.displayName,
        });
        await db
          .update(streamDestinations)
          .set({
            status: 'ready',
            platformStreamUrl: prepared.rtmpUrl,
            watchUrl: prepared.watchUrl,
          })
          .where(eq(streamDestinations.id, row.sdId));
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to prepare destination';
      if (err instanceof PlatformAuthError) {
        await markDestinationExpired(row.destId, msg).catch(() => {});
      }
      await db
        .update(streamDestinations)
        .set({ status: 'failed', error: msg })
        .where(eq(streamDestinations.id, row.sdId));
      console.error(`[stream.prepare] Destination ${row.sdId} failed:`, msg);
    }
  }
}

export async function endStreamPlatformBroadcasts(streamId: string): Promise<void> {
  const db = getDb();
  const [stream] = await db
    .select({ options: streams.options })
    .from(streams)
    .where(eq(streams.id, streamId))
    .limit(1);

  const deleteVodAfter = Boolean(
    (stream?.options as Record<string, unknown> | null)?.delete_vod_after
  );

  const rows = await db
    .select({
      sdId: streamDestinations.id,
      broadcastId: streamDestinations.platformBroadcastId,
      platform: destinations.platform,
      accessTokenEnc: destinations.accessTokenEnc,
    })
    .from(streamDestinations)
    .innerJoin(destinations, eq(streamDestinations.destinationId, destinations.id))
    .where(eq(streamDestinations.streamId, streamId));

  for (const row of rows) {
    if (!row.broadcastId || !row.accessTokenEnc) continue;
    try {
      const accessToken = decrypt(row.accessTokenEnc);
      if (row.platform === 'youtube') {
        await endYouTubeBroadcast({
          accessToken,
          broadcastId: row.broadcastId,
          deleteVodAfter,
        });
      } else if (row.platform === 'facebook') {
        await endFacebookLive({
          accessToken,
          liveVideoId: row.broadcastId,
          deleteVodAfter,
        });
      }
    } catch (err) {
      console.error(`[stream.finish] Error ending ${row.platform} broadcast:`, err);
    }
  }
}

export async function refreshExpiringTokens(): Promise<void> {
  const db = getDb();
  const threshold = new Date(Date.now() + 30 * 60_000);

  const expiring = await db
    .select({
      id: destinations.id,
      platform: destinations.platform,
      accessTokenEnc: destinations.accessTokenEnc,
      refreshTokenEnc: destinations.refreshTokenEnc,
      tokenExpiresAt: destinations.tokenExpiresAt,
    })
    .from(destinations)
    .where(
      and(
        eq(destinations.status, 'connected'),
        isNotNull(destinations.refreshTokenEnc),
        lte(destinations.tokenExpiresAt, threshold)
      )
    )
    .limit(50);

  for (const dest of expiring) {
    await ensureFreshAccessToken(dest).catch((err) => {
      console.error(`[tokens.refresh] Failed for ${dest.id}:`, err);
    });
  }
}
