'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createSupabaseServerClient, isSupabaseConfigured } from '@/lib/supabase/server';
import {
  clearLocalSessionCookie,
  ensureUserProvisioned,
  setLocalSessionCookie,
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

  const user = await ensureUserProvisioned({
    email: parsed.data.email,
    name: parsed.data.name ?? null,
  });
  await setLocalSessionCookie(user.id, user.email);
  return { ok: true };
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

  const user = await ensureUserProvisioned({
    email: parsed.data.email,
  });
  await setLocalSessionCookie(user.id, user.email);
  return { ok: true };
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

  // Local dev convenience: sign in directly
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
  redirect('/auth');
}
