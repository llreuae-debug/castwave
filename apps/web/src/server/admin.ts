import { eq } from 'drizzle-orm';
import { getDb, memberships } from '@castwave/db';
import { ForbiddenError } from '@castwave/shared';
import { requireUser, type AuthUser } from './auth';

export function isAdminEmail(email: string): boolean {
  const raw = process.env.ADMIN_EMAILS?.trim();
  if (!raw) return false;
  const allowlist = raw
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return allowlist.includes(email.trim().toLowerCase());
}

/**
 * Requires platform admin access.
 * - If ADMIN_EMAILS is set, only listed emails are allowed.
 * - If ADMIN_EMAILS is unset (local dev), workspace owners are allowed.
 */
export async function requireAdmin(): Promise<AuthUser> {
  const user = await requireUser();

  if (process.env.ADMIN_EMAILS?.trim()) {
    if (!isAdminEmail(user.email)) {
      throw new ForbiddenError('Platform administrator access required');
    }
    return user;
  }

  // Local dev fallback: allow workspace owners when ADMIN_EMAILS is not configured
  const db = getDb();
  const [ownerMembership] = await db
    .select({ id: memberships.id })
    .from(memberships)
    .where(eq(memberships.userId, user.id))
    .limit(1);

  if (!ownerMembership) {
    throw new ForbiddenError('Administrator access required');
  }

  return user;
}
