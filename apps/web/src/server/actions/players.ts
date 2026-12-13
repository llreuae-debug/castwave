'use server';

import crypto from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { and, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { streamPlayers } from '@castwave/db';
import { assertFeatureEnabled, PlanLimitError } from '@castwave/shared';
import { forWorkspace, getDb } from '@/server/db';
import type { ActionResult } from './auth';

export interface PlayerDTO {
  id: string;
  name: string;
  options: {
    controls?: string[];
    style?: 'dark' | 'light';
  };
  chatEnabled: boolean;
  chatPosition: 'left' | 'right' | 'bottom';
  hasPassword: boolean;
  allowedDomains: string[];
  embedToken: string;
  createdAt: string;
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 32).toString('hex');
  return `${salt}:${derived}`;
}

export async function verifyPlayerPasswordAction(
  embedToken: string,
  password: string
): Promise<{ ok: boolean }> {
  const db = getDb();
  const [player] = await db
    .select({ passwordHash: streamPlayers.passwordHash })
    .from(streamPlayers)
    .where(eq(streamPlayers.embedToken, embedToken))
    .limit(1);

  if (!player?.passwordHash) return { ok: true };
  const [salt, stored] = player.passwordHash.split(':');
  if (!salt || !stored) return { ok: false };
  const derived = crypto.scryptSync(password, salt, 32);
  const storedBuf = Buffer.from(stored, 'hex');
  return {
    ok: derived.length === storedBuf.length && crypto.timingSafeEqual(derived, storedBuf),
  };
}

export async function listPlayersAction(): Promise<{
  players: PlayerDTO[];
  playersEnabled: boolean;
  planName: string;
}> {
  const ctx = await forWorkspace('cohost');
  const db = getDb();

  const rows = await db
    .select()
    .from(streamPlayers)
    .where(eq(streamPlayers.workspaceId, ctx.workspaceId))
    .orderBy(desc(streamPlayers.createdAt));

  return {
    players: rows.map((p) => ({
      id: p.id,
      name: p.name,
      options: (p.options ?? { style: 'dark' }) as PlayerDTO['options'],
      chatEnabled: p.chatEnabled,
      chatPosition: (p.chatPosition as 'left' | 'right' | 'bottom') ?? 'right',
      hasPassword: Boolean(p.passwordHash),
      allowedDomains: p.allowedDomains,
      embedToken: p.embedToken,
      createdAt: p.createdAt.toISOString(),
    })),
    playersEnabled: ctx.plan.features.includes('players'),
    planName: ctx.plan.name,
  };
}

export async function createPlayerAction(name: string): Promise<ActionResult<PlayerDTO>> {
  const ctx = await forWorkspace('admin');
  const parsed = z.string().trim().min(1, 'Name is required').max(80).safeParse(name);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid name' };

  try {
    assertFeatureEnabled(ctx.plan, 'players', 'basic', 'Embeddable Stream Players');
  } catch (err) {
    if (err instanceof PlanLimitError) {
      return { ok: false, error: err.message, code: err.code, requiredPlan: err.requiredPlan };
    }
    throw err;
  }

  const db = getDb();
  const [created] = await db
    .insert(streamPlayers)
    .values({
      workspaceId: ctx.workspaceId,
      name: parsed.data,
      embedToken: crypto.randomBytes(16).toString('hex'),
    })
    .returning();

  revalidatePath('/players');
  return {
    ok: true,
    data: {
      id: created!.id,
      name: created!.name,
      options: (created!.options ?? { style: 'dark' }) as PlayerDTO['options'],
      chatEnabled: created!.chatEnabled,
      chatPosition: 'right',
      hasPassword: false,
      allowedDomains: created!.allowedDomains,
      embedToken: created!.embedToken,
      createdAt: created!.createdAt.toISOString(),
    },
  };
}

const updatePlayerSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(1).max(80),
  style: z.enum(['dark', 'light']),
  chatEnabled: z.boolean(),
  chatPosition: z.enum(['left', 'right', 'bottom']),
  password: z.string().max(100).optional(),
  clearPassword: z.boolean().optional(),
  allowedDomains: z.array(z.string().trim().min(1)).default([]),
});

export async function updatePlayerAction(
  input: z.infer<typeof updatePlayerSchema>
): Promise<ActionResult> {
  const ctx = await forWorkspace('admin');
  const parsed = updatePlayerSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid input' };

  const db = getDb();
  await db
    .update(streamPlayers)
    .set({
      name: parsed.data.name,
      options: {
        controls: ['play', 'volume', 'progress', 'fullscreen'],
        style: parsed.data.style,
      },
      chatEnabled: parsed.data.chatEnabled,
      chatPosition: parsed.data.chatPosition,
      allowedDomains: parsed.data.allowedDomains,
      ...(parsed.data.clearPassword
        ? { passwordHash: null }
        : parsed.data.password
          ? { passwordHash: hashPassword(parsed.data.password) }
          : {}),
    })
    .where(and(eq(streamPlayers.id, parsed.data.id), eq(streamPlayers.workspaceId, ctx.workspaceId)));

  revalidatePath('/players');
  return { ok: true };
}

export async function regeneratePlayerEmbedAction(
  id: string
): Promise<ActionResult<{ embedToken: string }>> {
  const ctx = await forWorkspace('admin');
  const db = getDb();
  const nextToken = crypto.randomBytes(16).toString('hex');
  const [updated] = await db
    .update(streamPlayers)
    .set({ embedToken: nextToken })
    .where(and(eq(streamPlayers.id, id), eq(streamPlayers.workspaceId, ctx.workspaceId)))
    .returning({ embedToken: streamPlayers.embedToken });

  if (!updated) return { ok: false, error: 'Player not found' };
  revalidatePath('/players');
  return { ok: true, data: { embedToken: updated.embedToken } };
}

export async function deletePlayerAction(id: string): Promise<ActionResult> {
  const ctx = await forWorkspace('admin');
  const db = getDb();
  await db
    .delete(streamPlayers)
    .where(and(eq(streamPlayers.id, id), eq(streamPlayers.workspaceId, ctx.workspaceId)));
  revalidatePath('/players');
  return { ok: true };
}
