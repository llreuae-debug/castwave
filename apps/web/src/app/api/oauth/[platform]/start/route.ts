import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { and, count, eq, ne } from 'drizzle-orm';
import { destinations } from '@castwave/db';
import {
  assertDestinationSlot,
  buildFacebookAuthUrl,
  buildTwitchAuthUrl,
  buildYouTubeAuthUrl,
  generatePkcePair,
  PlanLimitError,
  type OAuthPlatform,
} from '@castwave/shared';
import { forWorkspace, getDb } from '@/server/db';
import { OAUTH_STATE_COOKIE, signOAuthState } from '@/server/oauth-state';

const SUPPORTED: OAuthPlatform[] = ['youtube', 'facebook', 'twitch'];

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ platform: string }> }
) {
  const { platform: rawPlatform } = await context.params;
  const platform = rawPlatform.toLowerCase() as OAuthPlatform;
  const appUrl = process.env.APP_URL || req.nextUrl.origin;

  if (!SUPPORTED.includes(platform)) {
    return NextResponse.redirect(`${appUrl}/destinations?error=Unsupported+platform`);
  }

  let ctx;
  try {
    ctx = await forWorkspace('admin');
  } catch {
    return NextResponse.redirect(`${appUrl}/auth`);
  }

  // Check destination slot before redirecting to consent
  const db = getDb();
  const [cnt] = await db
    .select({ value: count() })
    .from(destinations)
    .where(and(eq(destinations.workspaceId, ctx.workspaceId), ne(destinations.status, 'disconnected')));

  try {
    assertDestinationSlot(ctx.plan, Number(cnt?.value ?? 0));
  } catch (err) {
    if (err instanceof PlanLimitError) {
      return NextResponse.redirect(
        `${appUrl}/destinations?limit=1&error=${encodeURIComponent(err.message)}`
      );
    }
    throw err;
  }

  const state = crypto.randomBytes(16).toString('hex');
  const redirectUri = `${appUrl}/api/oauth/${platform}/callback`;
  let authUrl = '';
  let codeVerifier: string | undefined;

  if (platform === 'youtube') {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    if (!clientId) {
      return NextResponse.redirect(
        `${appUrl}/destinations?error=${encodeURIComponent(
          'YouTube OAuth is not configured (set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env.local).'
        )}`
      );
    }
    const pkce = generatePkcePair();
    codeVerifier = pkce.codeVerifier;
    authUrl = buildYouTubeAuthUrl({
      clientId,
      redirectUri,
      state,
      codeChallenge: pkce.codeChallenge,
    });
  } else if (platform === 'facebook') {
    const appId = process.env.FACEBOOK_APP_ID;
    if (!appId) {
      return NextResponse.redirect(
        `${appUrl}/destinations?error=${encodeURIComponent(
          'Facebook OAuth is not configured (set FACEBOOK_APP_ID and FACEBOOK_APP_SECRET in .env.local).'
        )}`
      );
    }
    authUrl = buildFacebookAuthUrl({ appId, redirectUri, state });
  } else if (platform === 'twitch') {
    const clientId = process.env.TWITCH_CLIENT_ID;
    if (!clientId) {
      return NextResponse.redirect(
        `${appUrl}/destinations?error=${encodeURIComponent(
          'Twitch OAuth is not configured (set TWITCH_CLIENT_ID and TWITCH_CLIENT_SECRET in .env.local).'
        )}`
      );
    }
    authUrl = buildTwitchAuthUrl({ clientId, redirectUri, state });
  }

  const cookieVal = signOAuthState({
    state,
    platform,
    workspaceId: ctx.workspaceId,
    userId: ctx.user.id,
    codeVerifier,
    exp: Date.now() + 10 * 60_000,
  });

  const response = NextResponse.redirect(authUrl);
  response.cookies.set(OAUTH_STATE_COOKIE, cookieVal, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 600,
  });
  return response;
}
