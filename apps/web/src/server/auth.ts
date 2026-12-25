import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { eq, or } from 'drizzle-orm';
import {
  getDb,
  users,
  workspaces,
  memberships,
  streamKeys,
  studioSetups,
  studioRooms,
} from '@castwave/db';
import { createSupabaseServerClient, isSupabaseConfigured } from '@/lib/supabase/server';

const LOCAL_SESSION_COOKIE = 'cw_session';

export interface AuthUser {
  id: string;
  email: string;
  name: string | null;
  avatarUrl: string | null;
  googleId: string | null;
  defaultWorkspaceId: string | null;
}

const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;

function getSessionSecret(): string {
  return (
    process.env.ENCRYPTION_KEY ||
    process.env.AUTH_SECRET ||
    process.env.MEDIA_SHARED_SECRET ||
    'castwave-local-dev-secret-change-me'
  );
}

export function hashUserPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 32).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyUserPassword(password: string, storedHash: string | null | undefined): boolean {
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

export function signLocalSession(payload: { userId: string; email: string }): string {
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const data = Buffer.from(JSON.stringify({ ...payload, exp }), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(data)
    .digest('base64url');
  return `${data}.${sig}`;
}

export function verifyLocalSession(
  token: string
): { userId: string; email: string; exp?: number } | null {
  const [data, sig] = token.split('.');
  if (!data || !sig) return null;
  const expected = crypto
    .createHmac('sha256', getSessionSecret())
    .update(data)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as {
      userId?: string;
      email?: string;
      exp?: number;
    };
    if (!parsed.userId || !parsed.email) return null;
    if (typeof parsed.exp === 'number' && parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return { userId: parsed.userId, email: parsed.email };
  } catch {
    return null;
  }
}

export async function setLocalSessionCookie(userId: string, email: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(LOCAL_SESSION_COOKIE, signLocalSession({ userId, email }), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function clearLocalSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(LOCAL_SESSION_COOKIE);
}

/**
 * Ensures the user has a row in `users`, a Free workspace, owner membership,
 * 1 stream key, 1 default studio setup, and 1 Instant Studio room.
 */
export async function ensureUserProvisioned(opts: {
  userId?: string;
  email: string;
  name?: string | null;
  googleId?: string | null;
  avatarUrl?: string | null;
  passwordHash?: string | null;
}): Promise<AuthUser> {
  const db = getDb();
  const normalizedEmail = opts.email.trim().toLowerCase();

  const whereClause = opts.googleId
    ? or(eq(users.googleId, opts.googleId), eq(users.email, normalizedEmail))
    : eq(users.email, normalizedEmail);

  const existing = await db.select().from(users).where(whereClause).limit(1);

  if (existing[0] && existing[0].defaultWorkspaceId) {
    const cur = existing[0];
    const updates: {
      googleId?: string;
      avatarUrl?: string;
      name?: string;
      passwordHash?: string;
    } = {};
    if (opts.googleId && cur.googleId !== opts.googleId) updates.googleId = opts.googleId;
    if (opts.avatarUrl && cur.avatarUrl !== opts.avatarUrl) updates.avatarUrl = opts.avatarUrl;
    if (opts.name && !cur.name) updates.name = opts.name;
    if (opts.passwordHash && !cur.passwordHash) updates.passwordHash = opts.passwordHash;

    if (Object.keys(updates).length > 0) {
      await db.update(users).set(updates).where(eq(users.id, cur.id));
    }

    return {
      id: cur.id,
      email: cur.email,
      name: updates.name ?? cur.name,
      avatarUrl: updates.avatarUrl ?? cur.avatarUrl,
      googleId: updates.googleId ?? cur.googleId,
      defaultWorkspaceId: cur.defaultWorkspaceId,
    };
  }

  return await db.transaction(async (tx) => {
    let userRow = existing[0];
    if (!userRow) {
      const [inserted] = await tx
        .insert(users)
        .values({
          ...(opts.userId ? { id: opts.userId } : {}),
          email: normalizedEmail,
          googleId: opts.googleId ?? null,
          passwordHash: opts.passwordHash ?? null,
          avatarUrl: opts.avatarUrl ?? null,
          name: opts.name ?? normalizedEmail.split('@')[0] ?? 'Creator',
        })
        .returning();
      userRow = inserted!;
    } else if (opts.googleId || opts.avatarUrl || opts.passwordHash) {
      const [updated] = await tx
        .update(users)
        .set({
          googleId: userRow.googleId ?? opts.googleId ?? null,
          avatarUrl: opts.avatarUrl ?? userRow.avatarUrl ?? null,
          passwordHash: userRow.passwordHash ?? opts.passwordHash ?? null,
          name: userRow.name ?? opts.name ?? null,
        })
        .where(eq(users.id, userRow.id))
        .returning();
      if (updated) userRow = updated;
    }

    if (!userRow.defaultWorkspaceId) {
      const displayName = userRow.name || normalizedEmail.split('@')[0] || 'Creator';
      const [ws] = await tx
        .insert(workspaces)
        .values({
          name: `${displayName}'s Workspace`,
          ownerId: userRow.id,
          planCode: 'free',
        })
        .returning();

      await tx.insert(memberships).values({
        workspaceId: ws!.id,
        userId: userRow.id,
        role: 'owner',
      });

      await tx
        .update(users)
        .set({ defaultWorkspaceId: ws!.id })
        .where(eq(users.id, userRow.id));

      const rawKey = crypto.randomBytes(24).toString('hex');
      await tx.insert(streamKeys).values({
        workspaceId: ws!.id,
        name: 'Primary',
        key: rawKey,
      });

      const [setup] = await tx
        .insert(studioSetups)
        .values({
          workspaceId: ws!.id,
          name: 'Default',
        })
        .returning();

      const slugBase = displayName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 20) || 'studio';
      const uniqueSuffix = crypto.randomBytes(3).toString('hex');
      const slug = `${slugBase}-${uniqueSuffix}`.slice(0, 40);

      await tx.insert(studioRooms).values({
        workspaceId: ws!.id,
        isInstant: true,
        slug,
        inviteToken: crypto.randomBytes(16).toString('hex'),
        setupId: setup!.id,
        livekitRoom: `instant-${ws!.id}`,
      });

      return {
        id: userRow.id,
        email: userRow.email,
        name: userRow.name,
        avatarUrl: userRow.avatarUrl,
        googleId: userRow.googleId,
        defaultWorkspaceId: ws!.id,
      };
    }

    return {
      id: userRow.id,
      email: userRow.email,
      name: userRow.name,
      avatarUrl: userRow.avatarUrl,
      googleId: userRow.googleId,
      defaultWorkspaceId: userRow.defaultWorkspaceId,
    };
  });
}

export async function getDefaultOpenUser(): Promise<AuthUser> {
  const email = 'creator@castwave.tech';
  const db = getDb();
  const [existing] = await db
    .select()
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  if (existing && !existing.deletedAt && existing.defaultWorkspaceId) {
    return {
      id: existing.id,
      email: existing.email,
      name: existing.name,
      avatarUrl: existing.avatarUrl,
      googleId: existing.googleId,
      defaultWorkspaceId: existing.defaultWorkspaceId,
    };
  }

  try {
    return await ensureUserProvisioned({
      email,
      name: 'Creator',
    });
  } catch (err) {
    const code = (err as { code?: string } | null)?.code;
    if (code === '23505') {
      const [raced] = await db
        .select()
        .from(users)
        .where(eq(users.email, email))
        .limit(1);
      if (raced && !raced.deletedAt) {
        return {
          id: raced.id,
          email: raced.email,
          name: raced.name,
          avatarUrl: raced.avatarUrl,
          googleId: raced.googleId,
          defaultWorkspaceId: raced.defaultWorkspaceId,
        };
      }
    }
    throw err;
  }
}

export async function getOptionalUser(): Promise<AuthUser | null> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user?.email) {
        return ensureUserProvisioned({
          userId: user.id,
          email: user.email,
          name: (user.user_metadata?.full_name as string | undefined) ?? null,
        });
      }
    }
  }

  const cookieStore = await cookies();
  const raw = cookieStore.get(LOCAL_SESSION_COOKIE)?.value;
  if (raw) {
    const parsed = verifyLocalSession(raw);
    if (parsed) {
      const db = getDb();
      const [userRow] = await db
        .select()
        .from(users)
        .where(eq(users.id, parsed.userId))
        .limit(1);

      if (userRow && !userRow.deletedAt) {
        return {
          id: userRow.id,
          email: userRow.email,
          name: userRow.name,
          avatarUrl: userRow.avatarUrl,
          googleId: userRow.googleId,
          defaultWorkspaceId: userRow.defaultWorkspaceId,
        };
      }
    }
  }

  // Open access (no login gate): auto-provision default creator workspace
  return getDefaultOpenUser();
}

export async function requireUser(): Promise<AuthUser> {
  return getDefaultOpenUserIfNeeded();
}

async function getDefaultOpenUserIfNeeded(): Promise<AuthUser> {
  const user = await getOptionalUser();
  if (user) return user;
  return getDefaultOpenUser();
}
