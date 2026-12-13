import crypto from 'node:crypto';

const ACCESS_SECRET =
  process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET || 'castwave-dev-video-access-secret';

export function hashVideoPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 32).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyVideoPassword(password: string, storedHash: string | null | undefined): boolean {
  if (!storedHash) return false;
  const parts = storedHash.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hex] = parts;
  if (!salt || !hex) return false;
  const derived = crypto.scryptSync(password, salt, 32);
  const expected = Buffer.from(hex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export interface SignedAccessPayload {
  kind: 'video_unlock' | 'email_gate' | 'media_play';
  sub: string; // videoId, workspaceId, or mediaId
  exp: number; // unix seconds
  viewerId?: string;
}

export function signAccessToken(payload: SignedAccessPayload): string {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', ACCESS_SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}

export function verifyAccessToken(token: string | undefined | null): SignedAccessPayload | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;
  const expected = crypto.createHmac('sha256', ACCESS_SECRET).update(body).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as SignedAccessPayload;
    if (typeof parsed.exp !== 'number' || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export interface VideoAccessInput {
  visibility: string;
  publishAt: Date | null;
  passwordHash: string | null;
  emailGate: boolean;
  isWorkspaceMember?: boolean;
  passwordUnlocked?: boolean;
  emailGatePassed?: boolean;
  requiresPurchase?: boolean;
  hasActivePurchase?: boolean;
  now?: Date;
}

export type VideoAccessResult =
  | { allowed: true }
  | { allowed: false; reason: 'scheduled' | 'private' | 'password_required' | 'email_required' | 'purchase_required' };

/**
 * Pure access-control decision for hosted videos and gated streams.
 * Spec: public/unlisted, or password ok, or email gate passed, or active purchase.
 */
export function canWatchVideo(input: VideoAccessInput): VideoAccessResult {
  if (input.isWorkspaceMember) return { allowed: true };

  const now = input.now ?? new Date();
  if (input.publishAt && input.publishAt.getTime() > now.getTime()) {
    return { allowed: false, reason: 'scheduled' };
  }

  if (input.requiresPurchase && !input.hasActivePurchase) {
    return { allowed: false, reason: 'purchase_required' };
  }

  if (input.passwordHash && !input.passwordUnlocked) {
    return { allowed: false, reason: 'password_required' };
  }

  if (input.visibility === 'private' && !input.passwordHash && !input.hasActivePurchase) {
    return { allowed: false, reason: 'private' };
  }

  if (input.emailGate && !input.emailGatePassed) {
    return { allowed: false, reason: 'email_required' };
  }

  return { allowed: true };
}
