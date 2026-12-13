'use server';

import { revalidatePath } from 'next/cache';
import { and, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { streamPlayers, websites } from '@castwave/db';
import { assertFeatureEnabled, instantSlugSchema, PlanLimitError } from '@castwave/shared';
import { forWorkspace, getDb } from '@/server/db';
import type { ActionResult } from './auth';

export interface WebsiteDTO {
  id: string;
  subdomain: string;
  customDomain: string | null;
  domainVerifiedAt: string | null;
  title: string;
  branding: {
    accentColor?: string;
    tagline?: string;
  };
  playerId: string | null;
  createdAt: string;
}

const createWebsiteSchema = z.object({
  subdomain: instantSlugSchema,
  title: z.string().trim().min(1, 'Title is required').max(100),
});

const updateWebsiteSchema = z.object({
  id: z.string().uuid(),
  title: z.string().trim().min(1).max(100),
  customDomain: z.string().trim().max(120).optional().nullable(),
  playerId: z.string().uuid().optional().nullable(),
  accentColor: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .default('#4f46e5'),
  tagline: z.string().max(240).optional().default(''),
});

export async function listWebsitesAction() {
  const ctx = await forWorkspace('cohost');
  const db = getDb();

  const [siteRows, playerRows] = await Promise.all([
    db
      .select()
      .from(websites)
      .where(eq(websites.workspaceId, ctx.workspaceId))
      .orderBy(desc(websites.createdAt)),
    db
      .select({ id: streamPlayers.id, name: streamPlayers.name })
      .from(streamPlayers)
      .where(eq(streamPlayers.workspaceId, ctx.workspaceId)),
  ]);

  return {
    websites: siteRows.map((w) => ({
      id: w.id,
      subdomain: w.subdomain,
      customDomain: w.customDomain,
      domainVerifiedAt: w.domainVerifiedAt ? w.domainVerifiedAt.toISOString() : null,
      title: w.title,
      branding: (w.branding ?? {}) as WebsiteDTO['branding'],
      playerId: w.playerId,
      createdAt: w.createdAt.toISOString(),
    })),
    players: playerRows,
    websitesEnabled: ctx.plan.features.includes('websites'),
  };
}

export async function createWebsiteAction(
  input: z.infer<typeof createWebsiteSchema>
): Promise<ActionResult<WebsiteDTO>> {
  const ctx = await forWorkspace('admin');
  const parsed = createWebsiteSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid website settings' };
  }

  try {
    assertFeatureEnabled(ctx.plan, 'websites', 'basic', 'Custom Websites');
  } catch (err) {
    if (err instanceof PlanLimitError) {
      return { ok: false, error: err.message, code: err.code, requiredPlan: err.requiredPlan };
    }
    throw err;
  }

  const db = getDb();
  try {
    const [created] = await db
      .insert(websites)
      .values({
        workspaceId: ctx.workspaceId,
        subdomain: parsed.data.subdomain,
        title: parsed.data.title,
        branding: { accentColor: '#4f46e5', tagline: 'Watch our live broadcasts here.' },
      })
      .returning();

    revalidatePath('/websites');
    return {
      ok: true,
      data: {
        id: created!.id,
        subdomain: created!.subdomain,
        customDomain: created!.customDomain,
        domainVerifiedAt: null,
        title: created!.title,
        branding: (created!.branding ?? {}) as WebsiteDTO['branding'],
        playerId: created!.playerId,
        createdAt: created!.createdAt.toISOString(),
      },
    };
  } catch {
    return { ok: false, error: 'That subdomain is already taken. Try another one.' };
  }
}

export async function updateWebsiteAction(
  input: z.infer<typeof updateWebsiteSchema>
): Promise<ActionResult> {
  const ctx = await forWorkspace('admin');
  const parsed = updateWebsiteSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid input' };
  }

  const db = getDb();
  try {
    await db
      .update(websites)
      .set({
        title: parsed.data.title,
        customDomain: parsed.data.customDomain || null,
        playerId: parsed.data.playerId || null,
        branding: {
          accentColor: parsed.data.accentColor,
          tagline: parsed.data.tagline,
        },
      })
      .where(and(eq(websites.id, parsed.data.id), eq(websites.workspaceId, ctx.workspaceId)));

    revalidatePath('/websites');
    return { ok: true };
  } catch {
    return { ok: false, error: 'Custom domain is already in use by another website.' };
  }
}

export async function deleteWebsiteAction(id: string): Promise<ActionResult> {
  const ctx = await forWorkspace('admin');
  const db = getDb();
  await db
    .delete(websites)
    .where(and(eq(websites.id, id), eq(websites.workspaceId, ctx.workspaceId)));
  revalidatePath('/websites');
  return { ok: true };
}
