import { NextRequest, NextResponse } from 'next/server';
import { and, count, eq, ne } from 'drizzle-orm';
import { destinations } from '@castwave/db';
import {
  assertDestinationSlot,
  encrypt,
  exchangeFacebookCode,
  exchangeTwitchCode,
  exchangeYouTubeCode,
  getTwitchUser,
  listFacebookPages,
  listYouTubeChannels,
  PlanLimitError,
  type OAuthPlatform,
  type PlatformChannel,
} from '@castwave/shared';
import { forWorkspace, withWorkspaceLock } from '@/server/db';
import { OAUTH_STATE_COOKIE, verifyOAuthState } from '@/server/oauth-state';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ platform: string }> }
) {
  const { platform: rawPlatform } = await context.params;
  const platform = rawPlatform.toLowerCase() as OAuthPlatform;
  const appUrl = process.env.APP_URL || req.nextUrl.origin;

  const oauthError = req.nextUrl.searchParams.get('error');
  if (oauthError) {
    return NextResponse.redirect(
      `${appUrl}/destinations?error=${encodeURIComponent(`OAuth cancelled: ${oauthError}`)}`
    );
  }

  const code = req.nextUrl.searchParams.get('code');
  const state = req.nextUrl.searchParams.get('state');
  const cookieRaw = req.cookies.get(OAUTH_STATE_COOKIE)?.value;

  if (!code || !state || !cookieRaw) {
    return NextResponse.redirect(`${appUrl}/destinations?error=Missing+OAuth+state`);
  }

  const saved = verifyOAuthState(cookieRaw);
  if (!saved || saved.state !== state || saved.platform !== platform) {
    return NextResponse.redirect(`${appUrl}/destinations?error=Invalid+or+expired+OAuth+state`);
  }

  let ctx;
  try {
    ctx = await forWorkspace('admin');
  } catch {
    return NextResponse.redirect(`${appUrl}/auth`);
  }

  if (ctx.workspaceId !== saved.workspaceId) {
    return NextResponse.redirect(`${appUrl}/destinations?error=Workspace+mismatch`);
  }

  const redirectUri = `${appUrl}/api/oauth/${platform}/callback`;

  try {
    let channels: PlatformChannel[] = [];
    let accessToken = '';
    let refreshToken: string | null = null;
    let tokenExpiresAt: Date | null = null;

    if (platform === 'youtube') {
      const tokens = await exchangeYouTubeCode({
        code,
        clientId: process.env.GOOGLE_CLIENT_ID!,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
        redirectUri,
        codeVerifier: saved.codeVerifier ?? '',
      });
      accessToken = tokens.accessToken;
      refreshToken = tokens.refreshToken;
      tokenExpiresAt = tokens.expiresAt;
      channels = await listYouTubeChannels(accessToken);
    } else if (platform === 'facebook') {
      const tokens = await exchangeFacebookCode({
        code,
        appId: process.env.FACEBOOK_APP_ID!,
        appSecret: process.env.FACEBOOK_APP_SECRET!,
        redirectUri,
      });
      accessToken = tokens.accessToken;
      tokenExpiresAt = tokens.expiresAt;
      channels = await listFacebookPages(accessToken);
    } else if (platform === 'twitch') {
      const tokens = await exchangeTwitchCode({
        code,
        clientId: process.env.TWITCH_CLIENT_ID!,
        clientSecret: process.env.TWITCH_CLIENT_SECRET!,
        redirectUri,
      });
      accessToken = tokens.accessToken;
      refreshToken = tokens.refreshToken;
      tokenExpiresAt = tokens.expiresAt;
      const user = await getTwitchUser(accessToken, process.env.TWITCH_CLIENT_ID!);
      channels = [user];
    }

    if (channels.length === 0) {
      return NextResponse.redirect(
        `${appUrl}/destinations?error=${encodeURIComponent(
          `No ${platform} channel or page was found on this account.`
        )}`
      );
    }

    await withWorkspaceLock(ctx.workspaceId, async (tx) => {
      for (const ch of channels) {
        const [existing] = await tx
          .select({ id: destinations.id })
          .from(destinations)
          .where(
            and(
              eq(destinations.workspaceId, ctx.workspaceId),
              eq(destinations.platform, platform),
              eq(destinations.externalId, ch.externalId)
            )
          )
          .limit(1);

        const effectiveAccess = ch.accessTokenOverride || accessToken;
        const accessEnc = encrypt(effectiveAccess);
        const refreshEnc = refreshToken ? encrypt(refreshToken) : null;

        if (existing) {
          await tx
            .update(destinations)
            .set({
              displayName: ch.displayName,
              avatarUrl: ch.avatarUrl,
              accessTokenEnc: accessEnc,
              ...(refreshEnc ? { refreshTokenEnc: refreshEnc } : {}),
              tokenExpiresAt,
              status: 'connected',
              lastError: null,
            })
            .where(eq(destinations.id, existing.id));
        } else {
          const [cnt] = await tx
            .select({ value: count() })
            .from(destinations)
            .where(
              and(
                eq(destinations.workspaceId, ctx.workspaceId),
                ne(destinations.status, 'disconnected')
              )
            );
          assertDestinationSlot(ctx.plan, Number(cnt?.value ?? 0));

          await tx.insert(destinations).values({
            workspaceId: ctx.workspaceId,
            platform,
            targetKind: ch.targetKind,
            externalId: ch.externalId,
            displayName: ch.displayName,
            avatarUrl: ch.avatarUrl,
            accessTokenEnc: accessEnc,
            refreshTokenEnc: refreshEnc,
            tokenExpiresAt,
            status: 'connected',
            createdBy: ctx.user.id,
          });
        }
      }
    });

    const response = NextResponse.redirect(`${appUrl}/destinations?connected=${platform}`);
    response.cookies.delete(OAUTH_STATE_COOKIE);
    return response;
  } catch (err) {
    const msg =
      err instanceof PlanLimitError
        ? err.message
        : err instanceof Error
          ? err.message
          : 'OAuth connection failed';
    const response = NextResponse.redirect(
      `${appUrl}/destinations?error=${encodeURIComponent(msg)}`
    );
    response.cookies.delete(OAUTH_STATE_COOKIE);
    return response;
  }
}
