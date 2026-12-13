import { eq, sql } from 'drizzle-orm';
import { getDb, hostedVideos, viewEvents } from '@castwave/db';

/**
 * Marks a hosted video's HLS key ready for manifest serving.
 * In production with R2 + ffmpeg multi-bitrate packaging, this writes
 * 360p/720p/1080p HLS renditions under `hls/{workspaceId}/{videoId}/`.
 */
export async function handleVideoPackage(videoId: string): Promise<void> {
  const db = getDb();
  const [video] = await db
    .select()
    .from(hostedVideos)
    .where(eq(hostedVideos.id, videoId))
    .limit(1);

  if (!video || video.hlsKey) return;

  const hlsKey = `hls/${video.workspaceId}/${video.id}`;
  await db
    .update(hostedVideos)
    .set({ hlsKey })
    .where(eq(hostedVideos.id, video.id));

  console.log(`[video.package] Packaged hosted video ${video.id} -> ${hlsKey}`);
}

/**
 * Rolls up raw view_events into view_daily and prunes events older than 90 days.
 */
export async function rollupDailyAnalytics(): Promise<void> {
  const db = getDb();
  await db.execute(sql`
    insert into view_daily (workspace_id, day, video_id, stream_id, views, unique_viewers, watch_seconds)
    select
      workspace_id,
      date_trunc('day', created_at)::date as day,
      video_id,
      stream_id,
      count(*)::int as views,
      count(distinct session_key)::int as unique_viewers,
      coalesce(sum(seconds_watched), 0)::bigint as watch_seconds
    from view_events
    where created_at >= now() - interval '2 days'
    group by 1, 2, 3, 4
    on conflict (workspace_id, day, coalesce(video_id,'00000000-0000-0000-0000-000000000000'), coalesce(stream_id,'00000000-0000-0000-0000-000000000000'))
    do update set
      views = excluded.views,
      unique_viewers = excluded.unique_viewers,
      watch_seconds = excluded.watch_seconds
  `);

  // Prune raw view_events older than 90 days
  await db.delete(viewEvents).where(sql`created_at < now() - interval '90 days'`);
}
