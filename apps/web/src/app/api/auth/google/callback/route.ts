import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { ensureUserProvisioned, setLocalSessionCookie } from '@/server/auth';
import { getGoogleOAuthConfig, sanitizeNextPath } from '@/server/google-oauth';

export const dynamic = 'force-dynamic';

const OAUTH_COOKIE = 'cw_google_oauth';

interface OAuthCookiePayload {
  state: string;
  codeVerifier: string;
  next: string;
  redirectUri: string;
}

export async function GET(req: NextRequest) {
  const cfg = getGoogleOAuthConfig();
  if (!cfg) {
    return NextResponse.redirect(new URL('/auth?error=google_not_configured', req.url));
  }

  const errorParam = req.nextUrl.searchParams.get('error');
  if (errorParam) {
    return NextResponse.redirect(new URL('/auth?error=google_oauth_cancelled', req.url));
  }

  const code = req.nextUrl.searchParams.get('code');
  const state = req.nextUrl.searchParams.get('state');

  const cookieStore = await cookies();
  const rawCookie = cookieStore.get(OAUTH_COOKIE)?.value;
  cookieStore.delete(OAUTH_COOKIE);

  if (!code || !state || !rawCookie) {
    return NextResponse.redirect(new URL('/auth?error=google_oauth_failed', req.url));
  }

  let saved: OAuthCookiePayload;
  try {
    saved = JSON.parse(rawCookie) as OAuthCookiePayload;
  } catch {
    return NextResponse.redirect(new URL('/auth?error=google_oauth_failed', req.url));
  }

  const a = Buffer.from(saved.state || '');
  const b = Buffer.from(state);
  if (!saved.state || a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return NextResponse.redirect(new URL('/auth?error=google_oauth_state', req.url));
  }

  try {
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: cfg.clientId,
        client_secret: cfg.clientSecret,
        redirect_uri: saved.redirectUri,
        grant_type: 'authorization_code',
        code_verifier: saved.codeVerifier,
      }),
    });

    if (!tokenRes.ok) {
      return NextResponse.redirect(new URL('/auth?error=google_oauth_failed', req.url));
    }

    const tokens = (await tokenRes.json()) as { access_token?: string };
    if (!tokens.access_token) {
      return NextResponse.redirect(new URL('/auth?error=google_oauth_failed', req.url));
    }

    const userRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });

    if (!userRes.ok) {
      return NextResponse.redirect(new URL('/auth?error=google_oauth_failed', req.url));
    }

    const profile = (await userRes.json()) as {
      sub?: string;
      email?: string;
      email_verified?: boolean;
      name?: string;
      picture?: string;
    };

    if (!profile.email || profile.email_verified === false) {
      return NextResponse.redirect(new URL('/auth?error=google_email_unverified', req.url));
    }

    if (!process.env.DATABASE_URL && !process.env.POSTGRES_URL) {
      return NextResponse.redirect(new URL('/auth?error=database_not_configured', req.url));
    }

    const user = await ensureUserProvisioned({
      email: profile.email,
      name: profile.name ?? null,
      googleId: profile.sub ?? null,
      avatarUrl: profile.picture ?? null,
    });
    await setLocalSessionCookie(user.id, user.email);

    return NextResponse.redirect(new URL(sanitizeNextPath(saved.next), req.url));
  } catch (err) {
    console.error('[google-oauth-callback]', err);
    return NextResponse.redirect(new URL('/auth?error=google_oauth_failed', req.url));
  }
}
