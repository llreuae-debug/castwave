import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import {
  buildGoogleAuthUrl,
  generatePkcePair,
  getGoogleOAuthConfig,
  sanitizeNextPath,
} from '@/server/google-oauth';

export const dynamic = 'force-dynamic';

const OAUTH_COOKIE = 'cw_google_oauth';

export async function GET(req: NextRequest) {
  const cfg = getGoogleOAuthConfig();
  if (!cfg) {
    return NextResponse.redirect(new URL('/auth?error=google_not_configured', req.url));
  }

  const next = sanitizeNextPath(req.nextUrl.searchParams.get('next'));
  const state = crypto.randomBytes(24).toString('base64url');
  const { codeVerifier, codeChallenge } = generatePkcePair();
  const redirectUri =
    process.env.GOOGLE_REDIRECT_URI?.trim() ||
    `${req.nextUrl.origin}/api/auth/google/callback`;

  const cookieStore = await cookies();
  cookieStore.set(
    OAUTH_COOKIE,
    JSON.stringify({ state, codeVerifier, next, redirectUri }),
    {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 10,
    }
  );

  const authUrl = buildGoogleAuthUrl({
    clientId: cfg.clientId,
    redirectUri,
    state,
    codeChallenge,
  });

  return NextResponse.redirect(authUrl);
}
