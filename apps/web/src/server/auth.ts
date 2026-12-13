import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { eq } from 'drizzle-orm';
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
  defaultWorkspaceId: string | null;
}

function getSessionSecret(): string {
  return (
    process.env.ENCRYPTION_KEY ||
    process.env.MEDIA_SHARED_SECRET ||
    'castwave-local-dev-secret-change-me'
  );
}

export function signLocalSession(payload: { userId: string; email: string }): string {
  const data = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(data)
    .digest('base64url');
  return `${data}.${sig}`;
}

export function verifyLocalSession(token: string): { userId: string; email: string } | null {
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
    return JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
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
}): Promise<AuthUser> {
  const db = getDb();
  const normalizedEmail = opts.email.trim().toLowerCase();

  const existing = await db
    .select()
    .from(users)
    .where(eq(users.email, normalizedEmail))
    .limit(1);

  if (existing[0] && existing[0].defaultWorkspaceId) {
    return {
      id: existing[0].id,
      email: existing[0].email,
      name: existing[0].name,
      defaultWorkspaceId: existing[0].defaultWorkspaceId,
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
          name: opts.name ?? normalizedEmail.split('@')[0] ?? 'Creator',
        })
        .returning();
      userRow = inserted!;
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
        defaultWorkspaceId: ws!.id,
      };
    }

    return {
      id: userRow.id,
      email: userRow.email,
      name: userRow.name,
      defaultWorkspaceId: userRow.defaultWorkspaceId,
    };
  });
}

export async function getOptionalUser(): Promise<AuthUser | null> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return null;
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user || !user.email) return null;
    return ensureUserProvisioned({
      userId: user.id,
      email: user.email,
      name: (user.user_metadata?.full_name as string | undefined) ?? null,
    });
  }

  const cookieStore = await cookies();
  const raw = cookieStore.get(LOCAL_SESSION_COOKIE)?.value;
  if (!raw) return null;
  const parsed = verifyLocalSession(raw);
  if (!parsed) return null;

  const db = getDb();
  const [userRow] = await db
    .select()
    .from(users)
    .where(eq(users.id, parsed.userId))
    .limit(1);

  if (!userRow || userRow.deletedAt) return null;
  return {
    id: userRow.id,
    email: userRow.email,
    name: userRow.name,
    defaultWorkspaceId: userRow.defaultWorkspaceId,
  };
}

export async function requireUser(): Promise<AuthUser> {
  const user = await getOptionalUser();
  if (!user) {
    redirect('/auth');
  }
  return user;
}
