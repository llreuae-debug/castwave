import crypto from 'node:crypto';

export type OAuthPlatform = 'youtube' | 'facebook' | 'twitch';

export interface OAuthTokens {
  accessToken: string;
  refreshToken: string | null;
  expiresAt: Date | null;
}

export interface PlatformChannel {
  externalId: string;
  displayName: string;
  avatarUrl: string | null;
  targetKind: 'channel' | 'page' | 'account';
  accessTokenOverride?: string;
}

export interface PreparedBroadcast {
  broadcastId: string | null;
  rtmpUrl: string;
  watchUrl: string | null;
}

export class PlatformAuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PlatformAuthError';
  }
}

export function generatePkcePair(): { codeVerifier: string; codeChallenge: string } {
  const codeVerifier = crypto.randomBytes(32).toString('base64url');
  const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');
  return { codeVerifier, codeChallenge };
}

// ============================================================================
// YouTube (Google OAuth 2.0 + YouTube Data API v3)
// ============================================================================

export function buildYouTubeAuthUrl(opts: {
  clientId: string;
  redirectUri: string;
  state: string;
  codeChallenge: string;
}): string {
  const params = new URLSearchParams({
    client_id: opts.clientId,
    redirect_uri: opts.redirectUri,
    response_type: 'code',
    scope: 'https://www.googleapis.com/auth/youtube',
    access_type: 'offline',
    prompt: 'consent',
    state: opts.state,
    code_challenge: opts.codeChallenge,
    code_challenge_method: 'S256',
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

export async function exchangeYouTubeCode(opts: {
  code: string;
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  codeVerifier: string;
}): Promise<OAuthTokens> {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code: opts.code,
      client_id: opts.clientId,
      client_secret: opts.clientSecret,
      redirect_uri: opts.redirectUri,
      code_verifier: opts.codeVerifier,
      grant_type: 'authorization_code',
    }),
  });
  const data = (await res.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    error_description?: string;
    error?: string;
  };
  if (!res.ok || !data.access_token) {
    throw new PlatformAuthError(data.error_description || data.error || 'YouTube token exchange failed');
  }
  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token ?? null,
    expiresAt: data.expires_in ? new Date(Date.now() + data.expires_in * 1000) : null,
  };
}

export async function refreshYouTubeToken(opts: {
  refreshToken: string;
  clientId: string;
  clientSecret: string;
}): Promise<OAuthTokens> {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      refresh_token: opts.refreshToken,
      client_id: opts.clientId,
      client_secret: opts.clientSecret,
      grant_type: 'refresh_token',
    }),
  });
  const data = (await res.json()) as {
    access_token?: string;
    expires_in?: number;
    error_description?: string;
    error?: string;
  };
  if (!res.ok || !data.access_token) {
    throw new PlatformAuthError(data.error_description || data.error || 'YouTube token refresh failed');
  }
  return {
    accessToken: data.access_token,
    refreshToken: opts.refreshToken,
    expiresAt: data.expires_in ? new Date(Date.now() + data.expires_in * 1000) : null,
  };
}

export async function listYouTubeChannels(accessToken: string): Promise<PlatformChannel[]> {
  const res = await fetch(
    'https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true',
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  const data = (await res.json()) as {
    items?: Array<{
      id: string;
      snippet?: { title?: string; thumbnails?: { default?: { url?: string } } };
    }>;
    error?: { message?: string };
  };
  if (!res.ok) {
    throw new Error(data.error?.message || 'Failed to fetch YouTube channels');
  }
  return (data.items ?? []).map((item) => ({
    externalId: item.id,
    displayName: item.snippet?.title || 'YouTube Channel',
    avatarUrl: item.snippet?.thumbnails?.default?.url ?? null,
    targetKind: 'channel',
  }));
}

export async function prepareYouTubeBroadcast(opts: {
  accessToken: string;
  title: string;
  description?: string | null;
  scheduledAt: Date;
  privacy?: 'public' | 'unlisted' | 'private';
  resolution?: '720p' | '1080p';
  enableDvr?: boolean;
  madeForKids?: boolean;
}): Promise<PreparedBroadcast> {
  const headers = {
    Authorization: `Bearer ${opts.accessToken}`,
    'Content-Type': 'application/json',
  };

  // 1. Create liveBroadcast
  const broadcastRes = await fetch(
    'https://www.googleapis.com/youtube/v3/liveBroadcasts?part=snippet,status,contentDetails',
    {
      method: 'POST',
      headers,
      body: JSON.stringify({
        snippet: {
          title: opts.title.slice(0, 100),
          description: opts.description ?? '',
          scheduledStartTime: opts.scheduledAt.toISOString(),
        },
        status: {
          privacyStatus: opts.privacy ?? 'unlisted',
          selfDeclaredMadeForKids: Boolean(opts.madeForKids),
        },
        contentDetails: {
          enableAutoStart: true,
          enableAutoStop: true,
          enableDvr: opts.enableDvr ?? true,
        },
      }),
    }
  );
  const broadcastData = (await broadcastRes.json()) as {
    id?: string;
    error?: { message?: string; errors?: Array<{ reason?: string }> };
  };
  if (!broadcastRes.ok || !broadcastData.id) {
    const reason = broadcastData.error?.errors?.[0]?.reason;
    if (reason === 'liveStreamingNotEnabled') {
      throw new Error(
        'YouTube live streaming is not enabled on this channel yet (YouTube requires up to 24 hours after activation).'
      );
    }
    if (broadcastRes.status === 401) {
      throw new PlatformAuthError(broadcastData.error?.message || 'YouTube token expired');
    }
    throw new Error(broadcastData.error?.message || 'Failed to create YouTube broadcast');
  }

  // 2. Create liveStream
  const streamRes = await fetch(
    'https://www.googleapis.com/youtube/v3/liveStreams?part=snippet,cdn',
    {
      method: 'POST',
      headers,
      body: JSON.stringify({
        snippet: { title: `Castwave — ${opts.title.slice(0, 80)}` },
        cdn: {
          frameRate: '30fps',
          ingestionType: 'rtmp',
          resolution: opts.resolution ?? '720p',
        },
      }),
    }
  );
  const streamData = (await streamRes.json()) as {
    id?: string;
    cdn?: { ingestionInfo?: { ingestionAddress?: string; streamName?: string } };
    error?: { message?: string };
  };
  if (!streamRes.ok || !streamData.id || !streamData.cdn?.ingestionInfo?.ingestionAddress) {
    throw new Error(streamData.error?.message || 'Failed to create YouTube liveStream');
  }

  // 3. Bind liveBroadcast to liveStream
  const bindUrl = `https://www.googleapis.com/youtube/v3/liveBroadcasts/bind?id=${encodeURIComponent(
    broadcastData.id
  )}&part=id,contentDetails&streamId=${encodeURIComponent(streamData.id)}`;
  const bindRes = await fetch(bindUrl, { method: 'POST', headers });
  if (!bindRes.ok) {
    const bindErr = (await bindRes.json().catch(() => ({}))) as { error?: { message?: string } };
    throw new Error(bindErr.error?.message || 'Failed to bind YouTube broadcast to stream');
  }

  const base = streamData.cdn.ingestionInfo.ingestionAddress.replace(/\/+$/, '');
  const key = streamData.cdn.ingestionInfo.streamName ?? '';
  return {
    broadcastId: broadcastData.id,
    rtmpUrl: `${base}/${key}`,
    watchUrl: `https://www.youtube.com/watch?v=${broadcastData.id}`,
  };
}

export async function endYouTubeBroadcast(opts: {
  accessToken: string;
  broadcastId: string;
  deleteVodAfter?: boolean;
}): Promise<void> {
  const headers = { Authorization: `Bearer ${opts.accessToken}` };

  await fetch(
    `https://www.googleapis.com/youtube/v3/liveBroadcasts/transition?broadcastStatus=complete&id=${encodeURIComponent(
      opts.broadcastId
    )}&part=status`,
    { method: 'POST', headers }
  ).catch(() => {});

  if (opts.deleteVodAfter) {
    await fetch(
      `https://www.googleapis.com/youtube/v3/videos?id=${encodeURIComponent(opts.broadcastId)}`,
      { method: 'DELETE', headers }
    ).catch(() => {});
  }
}

// ============================================================================
// Facebook (Meta Graph API v21.0 — Pages)
// ============================================================================

export function buildFacebookAuthUrl(opts: {
  appId: string;
  redirectUri: string;
  state: string;
}): string {
  const params = new URLSearchParams({
    client_id: opts.appId,
    redirect_uri: opts.redirectUri,
    state: opts.state,
    scope: 'pages_show_list,pages_read_engagement,publish_video',
    response_type: 'code',
  });
  return `https://www.facebook.com/v21.0/dialog/oauth?${params.toString()}`;
}

export async function exchangeFacebookCode(opts: {
  code: string;
  appId: string;
  appSecret: string;
  redirectUri: string;
}): Promise<OAuthTokens> {
  const shortParams = new URLSearchParams({
    client_id: opts.appId,
    client_secret: opts.appSecret,
    redirect_uri: opts.redirectUri,
    code: opts.code,
  });
  const shortRes = await fetch(
    `https://graph.facebook.com/v21.0/oauth/access_token?${shortParams.toString()}`
  );
  const shortData = (await shortRes.json()) as {
    access_token?: string;
    expires_in?: number;
    error?: { message?: string };
  };
  if (!shortRes.ok || !shortData.access_token) {
    throw new PlatformAuthError(shortData.error?.message || 'Facebook token exchange failed');
  }

  // Exchange for long-lived user token
  const longParams = new URLSearchParams({
    grant_type: 'fb_exchange_token',
    client_id: opts.appId,
    client_secret: opts.appSecret,
    fb_exchange_token: shortData.access_token,
  });
  const longRes = await fetch(
    `https://graph.facebook.com/v21.0/oauth/access_token?${longParams.toString()}`
  );
  const longData = (await longRes.json().catch(() => ({}))) as {
    access_token?: string;
    expires_in?: number;
  };

  const finalToken = longData.access_token || shortData.access_token;
  const expiresIn = longData.expires_in || shortData.expires_in;

  return {
    accessToken: finalToken,
    refreshToken: null,
    expiresAt: expiresIn ? new Date(Date.now() + expiresIn * 1000) : null,
  };
}

export async function listFacebookPages(userAccessToken: string): Promise<PlatformChannel[]> {
  const res = await fetch(
    `https://graph.facebook.com/v21.0/me/accounts?fields=id,name,access_token,picture&access_token=${encodeURIComponent(
      userAccessToken
    )}`
  );
  const data = (await res.json()) as {
    data?: Array<{
      id: string;
      name: string;
      access_token?: string;
      picture?: { data?: { url?: string } };
    }>;
    error?: { message?: string };
  };
  if (!res.ok) {
    throw new Error(data.error?.message || 'Failed to fetch Facebook pages');
  }
  return (data.data ?? []).map((p) => ({
    externalId: p.id,
    displayName: p.name,
    avatarUrl: p.picture?.data?.url ?? null,
    targetKind: 'page',
    accessTokenOverride: p.access_token,
  }));
}

export async function prepareFacebookLive(opts: {
  accessToken: string;
  pageId: string;
  title: string;
  description?: string | null;
}): Promise<PreparedBroadcast> {
  const res = await fetch(
    `https://graph.facebook.com/v21.0/${encodeURIComponent(opts.pageId)}/live_videos`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        access_token: opts.accessToken,
        status: 'LIVE_NOW',
        title: opts.title,
        description: opts.description ?? '',
      }),
    }
  );
  const data = (await res.json()) as {
    id?: string;
    secure_stream_url?: string;
    stream_url?: string;
    permalink_url?: string;
    error?: { message?: string; code?: number };
  };
  if (!res.ok || !data.id || !(data.secure_stream_url || data.stream_url)) {
    if (data.error?.code === 190 || res.status === 401) {
      throw new PlatformAuthError(data.error?.message || 'Facebook token expired');
    }
    throw new Error(data.error?.message || 'Failed to create Facebook live video');
  }
  return {
    broadcastId: data.id,
    rtmpUrl: (data.secure_stream_url || data.stream_url)!,
    watchUrl: data.permalink_url ? `https://www.facebook.com${data.permalink_url}` : null,
  };
}

export async function endFacebookLive(opts: {
  accessToken: string;
  liveVideoId: string;
  deleteVodAfter?: boolean;
}): Promise<void> {
  await fetch(
    `https://graph.facebook.com/v21.0/${encodeURIComponent(opts.liveVideoId)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        access_token: opts.accessToken,
        end_live_video: true,
      }),
    }
  ).catch(() => {});

  if (opts.deleteVodAfter) {
    await fetch(
      `https://graph.facebook.com/v21.0/${encodeURIComponent(
        opts.liveVideoId
      )}?access_token=${encodeURIComponent(opts.accessToken)}`,
      { method: 'DELETE' }
    ).catch(() => {});
  }
}

// ============================================================================
// Twitch (OAuth 2.0 + Helix API)
// ============================================================================

export function buildTwitchAuthUrl(opts: {
  clientId: string;
  redirectUri: string;
  state: string;
}): string {
  const params = new URLSearchParams({
    client_id: opts.clientId,
    redirect_uri: opts.redirectUri,
    response_type: 'code',
    scope: 'channel:read:stream_key channel:manage:broadcast',
    state: opts.state,
  });
  return `https://id.twitch.tv/oauth2/authorize?${params.toString()}`;
}

export async function exchangeTwitchCode(opts: {
  code: string;
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}): Promise<OAuthTokens> {
  const res = await fetch('https://id.twitch.tv/oauth2/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: opts.clientId,
      client_secret: opts.clientSecret,
      code: opts.code,
      grant_type: 'authorization_code',
      redirect_uri: opts.redirectUri,
    }),
  });
  const data = (await res.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    message?: string;
  };
  if (!res.ok || !data.access_token) {
    throw new PlatformAuthError(data.message || 'Twitch token exchange failed');
  }
  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token ?? null,
    expiresAt: data.expires_in ? new Date(Date.now() + data.expires_in * 1000) : null,
  };
}

export async function refreshTwitchToken(opts: {
  refreshToken: string;
  clientId: string;
  clientSecret: string;
}): Promise<OAuthTokens> {
  const res = await fetch('https://id.twitch.tv/oauth2/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: opts.clientId,
      client_secret: opts.clientSecret,
      refresh_token: opts.refreshToken,
      grant_type: 'refresh_token',
    }),
  });
  const data = (await res.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    message?: string;
  };
  if (!res.ok || !data.access_token) {
    throw new PlatformAuthError(data.message || 'Twitch token refresh failed');
  }
  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token ?? opts.refreshToken,
    expiresAt: data.expires_in ? new Date(Date.now() + data.expires_in * 1000) : null,
  };
}

export async function getTwitchUser(
  accessToken: string,
  clientId: string
): Promise<PlatformChannel & { login: string }> {
  const res = await fetch('https://api.twitch.tv/helix/users', {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Client-Id': clientId,
    },
  });
  const data = (await res.json()) as {
    data?: Array<{
      id: string;
      login: string;
      display_name: string;
      profile_image_url?: string;
    }>;
    message?: string;
  };
  const user = data.data?.[0];
  if (!res.ok || !user) {
    throw new Error(data.message || 'Failed to fetch Twitch user');
  }
  return {
    externalId: user.id,
    displayName: user.display_name || user.login,
    login: user.login,
    avatarUrl: user.profile_image_url ?? null,
    targetKind: 'channel',
  };
}

export async function prepareTwitchStream(opts: {
  accessToken: string;
  clientId: string;
  broadcasterId: string;
  title: string;
  channelName?: string;
}): Promise<PreparedBroadcast> {
  const headers = {
    Authorization: `Bearer ${opts.accessToken}`,
    'Client-Id': opts.clientId,
    'Content-Type': 'application/json',
  };

  // Update broadcast title (best-effort)
  await fetch(
    `https://api.twitch.tv/helix/channels?broadcaster_id=${encodeURIComponent(opts.broadcasterId)}`,
    {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ title: opts.title.slice(0, 140) }),
    }
  ).catch(() => {});

  // Fetch stream key
  const keyRes = await fetch(
    `https://api.twitch.tv/helix/streams/key?broadcaster_id=${encodeURIComponent(
      opts.broadcasterId
    )}`,
    { headers }
  );
  const keyData = (await keyRes.json()) as {
    data?: Array<{ stream_key?: string }>;
    message?: string;
  };
  const streamKey = keyData.data?.[0]?.stream_key;
  if (!keyRes.ok || !streamKey) {
    if (keyRes.status === 401) {
      throw new PlatformAuthError(keyData.message || 'Twitch token expired');
    }
    throw new Error(keyData.message || 'Failed to fetch Twitch stream key');
  }

  return {
    broadcastId: null,
    rtmpUrl: `rtmp://live.twitch.tv/app/${streamKey}`,
    watchUrl: opts.channelName ? `https://twitch.tv/${opts.channelName.toLowerCase()}` : null,
  };
}
