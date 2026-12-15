'use server';

import { redirect } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { getDb, users } from '@castwave/db';
import { createSupabaseServerClient, isSupabaseConfigured } from '@/lib/supabase/server';
import {
  clearLocalSessionCookie,
  ensureUserProvisioned,
  hashUserPassword,
  setLocalSessionCookie,
  verifyUserPassword,
} from '@/server/auth';

const emailPasswordSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  name: z.string().trim().max(80).optional(),
});

const magicLinkSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
});

export interface ActionResult<T = undefined> {
  ok: boolean;
  error?: string;
  code?: string;
  requiredPlan?: string;
  data?: T;
}

export async function signUpAction(input: z.infer<typeof emailPasswordSchema>): Promise<ActionResult> {
  const parsed = emailPasswordSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid input' };
  }

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase!.auth.signUp({
      email: parsed.data.email,
      password: parsed.data.password,
      options: {
        data: { full_name: parsed.data.name },
      },
    });
    if (error) return { ok: false, error: error.message };
    if (data.user) {
      await ensureUserProvisioned({
        userId: data.user.id,
        email: parsed.data.email,
        name: parsed.data.name ?? null,
      });
    }
    return { ok: true };
  }

  try {
    const db = getDb();
    const normalizedEmail = parsed.data.email.toLowerCase();
    const [existing] = await db
      .select({ id: users.id, googleId: users.googleId })
      .from(users)
      .where(eq(users.email, normalizedEmail))
      .limit(1);

    if (existing) {
      return {
        ok: false,
        error: existing.googleId
          ? 'An account with this email already exists via Google. Please continue with Google.'
          : 'An account with this email already exists. Please sign in instead.',
      };
    }

    const user = await ensureUserProvisioned({
      email: normalizedEmail,
      name: parsed.data.name ?? null,
      passwordHash: hashUserPassword(parsed.data.password),
    });
    await setLocalSessionCookie(user.id, user.email);
    return { ok: true };
  } catch (err) {
    console.error('[signUpAction]', err);
    return { ok: false, error: 'Unable to create account right now. Please try again.' };
  }
}

export async function signInAction(input: z.infer<typeof emailPasswordSchema>): Promise<ActionResult> {
  const parsed = emailPasswordSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid input' };
  }

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase!.auth.signInWithPassword({
      email: parsed.data.email,
      password: parsed.data.password,
    });
    if (error) return { ok: false, error: error.message };
    if (data.user) {
      await ensureUserProvisioned({
        userId: data.user.id,
        email: parsed.data.email,
      });
    }
    return { ok: true };
  }

  try {
    const db = getDb();
    const normalizedEmail = parsed.data.email.toLowerCase();
    const [existing] = await db
      .select({
        id: users.id,
        email: users.email,
        passwordHash: users.passwordHash,
        googleId: users.googleId,
        deletedAt: users.deletedAt,
      })
      .from(users)
      .where(eq(users.email, normalizedEmail))
      .limit(1);

    if (!existing || existing.deletedAt) {
      return { ok: false, error: 'Invalid email or password.' };
    }

    if (!existing.passwordHash) {
      return {
        ok: false,
        error: existing.googleId
          ? 'This account uses Google Sign-In. Please click Google below.'
          : 'Invalid email or password.',
      };
    }

    if (!verifyUserPassword(parsed.data.password, existing.passwordHash)) {
      return { ok: false, error: 'Invalid email or password.' };
    }

    const user = await ensureUserProvisioned({ email: existing.email });
    await setLocalSessionCookie(user.id, user.email);
    return { ok: true };
  } catch (err) {
    console.error('[signInAction]', err);
    return { ok: false, error: 'Unable to sign in right now. Please try again.' };
  }
}

export async function sendMagicLinkAction(
  input: z.infer<typeof magicLinkSchema>
): Promise<ActionResult> {
  const parsed = magicLinkSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid email' };
  }

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const appUrl = process.env.APP_URL || 'http://localhost:3000';
    const { error } = await supabase!.auth.signInWithOtp({
      email: parsed.data.email,
      options: { emailRedirectTo: `${appUrl}/auth/callback` },
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  }

  if (process.env.NODE_ENV === 'production') {
    return {
      ok: false,
      error: 'Please use Google Sign-In or Email & Password to sign in.',
    };
  }

  // Local dev convenience only
  const user = await ensureUserProvisioned({ email: parsed.data.email });
  await setLocalSessionCookie(user.id, user.email);
  return { ok: true };
}

export async function signOutAction(): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    await supabase?.auth.signOut();
  }
  await clearLocalSessionCookie();
  redirect('/auth?signed_out=1');
}
