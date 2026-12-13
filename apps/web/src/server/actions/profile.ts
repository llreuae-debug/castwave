'use server';

import { revalidatePath } from 'next/cache';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { getDb, users } from '@castwave/db';
import { requireUser } from '@/server/auth';
import type { ActionResult } from './auth';

const updateProfileSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(80),
  theme: z.enum(['system', 'light', 'dark']),
});

export async function getProfileAction() {
  const user = await requireUser();
  const db = getDb();
  const [row] = await db.select().from(users).where(eq(users.id, user.id)).limit(1);
  return {
    id: user.id,
    email: user.email,
    name: row?.name ?? '',
    theme: (row?.theme as 'system' | 'light' | 'dark') ?? 'system',
  };
}

export async function updateProfileAction(
  input: z.infer<typeof updateProfileSchema>
): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = updateProfileSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid profile data' };
  }

  const db = getDb();
  await db
    .update(users)
    .set({ name: parsed.data.name, theme: parsed.data.theme })
    .where(eq(users.id, user.id));

  revalidatePath('/profile');
  revalidatePath('/');
  return { ok: true };
}
