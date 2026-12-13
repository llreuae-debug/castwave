import crypto from 'node:crypto';
import type { OAuthPlatform } from '@castwave/shared';

export const OAUTH_STATE_COOKIE = 'cw_oauth_state';

export interface OAuthStatePayload {
  state: string;
  platform: OAuthPlatform;
  workspaceId: string;
  userId: string;
  codeVerifier?: string;
  exp: number;
}

function getSecret(): string {
  return (
    process.env.ENCRYPTION_KEY ||
    process.env.MEDIA_SHARED_SECRET ||
    'castwave-oauth-state-dev-secret'
  );
}

export function signOAuthState(payload: OAuthStatePayload): string {
  const data = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getSecret()).update(data).digest('base64url');
  return `${data}.${sig}`;
}

export function verifyOAuthState(token: string): OAuthStatePayload | null {
  const [data, sig] = token.split('.');
  if (!data || !sig) return null;
  const expected = crypto.createHmac('sha256', getSecret()).update(data).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as OAuthStatePayload;
    if (Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}
