import { describe, expect, it, vi, afterEach } from 'vitest';
import {
  endFacebookLive,
  endYouTubeBroadcast,
  generatePkcePair,
  prepareFacebookLive,
  prepareTwitchStream,
  prepareYouTubeBroadcast,
} from './platforms.js';

describe('platform API clients', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('generates valid PKCE pair', () => {
    const { codeVerifier, codeChallenge } = generatePkcePair();
    expect(codeVerifier.length).toBeGreaterThan(30);
    expect(codeChallenge.length).toBeGreaterThan(30);
    expect(codeChallenge).not.toBe(codeVerifier);
  });

  it('prepares YouTube broadcast (liveBroadcast + liveStream + bind)', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: 'yt-bc-123' }), { status: 200 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: 'yt-st-456',
            cdn: {
              ingestionInfo: {
                ingestionAddress: 'rtmp://a.rtmp.youtube.com/live2',
                streamName: 'abcd-efgh',
              },
            },
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: 'yt-bc-123' }), { status: 200 }));

    const result = await prepareYouTubeBroadcast({
      accessToken: 'tok',
      title: 'Test Show',
      scheduledAt: new Date('2026-12-14T12:00:00Z'),
      privacy: 'unlisted',
    });

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(result).toEqual({
      broadcastId: 'yt-bc-123',
      rtmpUrl: 'rtmp://a.rtmp.youtube.com/live2/abcd-efgh',
      watchUrl: 'https://www.youtube.com/watch?v=yt-bc-123',
    });
  });

  it('surfaces helpful message when YouTube live streaming is not enabled yet', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          error: {
            message: 'The user is not enabled for live streaming.',
            errors: [{ reason: 'liveStreamingNotEnabled' }],
          },
        }),
        { status: 403 }
      )
    );

    await expect(
      prepareYouTubeBroadcast({
        accessToken: 'tok',
        title: 'Test',
        scheduledAt: new Date(),
      })
    ).rejects.toThrow(/24 hours/i);
  });

  it('ends YouTube broadcast and deletes VOD when deleteVodAfter is true', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response('{}', { status: 200 }));

    await endYouTubeBroadcast({
      accessToken: 'tok',
      broadcastId: 'yt-bc-123',
      deleteVodAfter: true,
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain('broadcastStatus=complete');
    expect(fetchMock.mock.calls[1]?.[1]?.method).toBe('DELETE');
  });

  it('prepares and ends Facebook live video', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: 'fb-999',
            secure_stream_url: 'rtmps://live-api-s.facebook.com:443/rtmp/fb-key',
            permalink_url: '/page/videos/fb-999/',
          }),
          { status: 200 }
        )
      )
      .mockResolvedValue(new Response('{}', { status: 200 }));

    const prep = await prepareFacebookLive({
      accessToken: 'fb-tok',
      pageId: 'page-1',
      title: 'FB Show',
    });
    expect(prep.broadcastId).toBe('fb-999');
    expect(prep.rtmpUrl).toContain('fb-key');
    expect(prep.watchUrl).toBe('https://www.facebook.com/page/videos/fb-999/');

    await endFacebookLive({ accessToken: 'fb-tok', liveVideoId: 'fb-999', deleteVodAfter: true });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('prepares Twitch stream by updating title and fetching stream key', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ data: [{ stream_key: 'live_12345_secret' }] }), {
          status: 200,
        })
      );

    const prep = await prepareTwitchStream({
      accessToken: 'tw-tok',
      clientId: 'tw-client',
      broadcasterId: '42',
      title: 'Twitch Live',
      channelName: 'CastwaveTV',
    });

    expect(prep.rtmpUrl).toBe('rtmp://live.twitch.tv/app/live_12345_secret');
    expect(prep.watchUrl).toBe('https://twitch.tv/castwavetv');
  });
});
