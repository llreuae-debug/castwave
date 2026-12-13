'use server';

import { and, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { products, studioRooms } from '@castwave/db';
import { assertFeatureEnabled, PlanLimitError } from '@castwave/shared';
import { forWorkspace, getDb } from '@/server/db';
import type { ActionResult } from './auth';

export interface ProductDTO {
  id: string;
  name: string;
  priceCents: number | null;
  currency: string;
  url: string;
}

export async function saveStudioScriptAction(input: {
  roomId: string;
  script: string;
}): Promise<ActionResult> {
  const ctx = await forWorkspace('cohost');
  const parsed = z
    .object({ roomId: z.string().uuid(), script: z.string().max(20_000) })
    .safeParse(input);
  if (!parsed.success) return { ok: false, error: 'Invalid script input' };

  try {
    assertFeatureEnabled(ctx.plan, 'teleprompter', 'professional', 'Studio Teleprompter');
  } catch (err) {
    if (err instanceof PlanLimitError) {
      return { ok: false, error: err.message, code: err.code, requiredPlan: err.requiredPlan };
    }
    throw err;
  }

  const db = getDb();
  await db
    .update(studioRooms)
    .set({ script: parsed.data.script })
    .where(and(eq(studioRooms.id, parsed.data.roomId), eq(studioRooms.workspaceId, ctx.workspaceId)));

  return { ok: true };
}

export async function listProductsAction(): Promise<{
  products: ProductDTO[];
  liveSalesEnabled: boolean;
  teleprompterEnabled: boolean;
}> {
  const ctx = await forWorkspace('cohost');
  const db = getDb();

  const rows = await db
    .select()
    .from(products)
    .where(eq(products.workspaceId, ctx.workspaceId))
    .orderBy(desc(products.createdAt))
    .limit(50);

  return {
    products: rows.map((p) => ({
      id: p.id,
      name: p.name,
      priceCents: p.priceCents,
      currency: p.currency,
      url: p.url,
    })),
    liveSalesEnabled: ctx.plan.features.includes('live_sales'),
    teleprompterEnabled: ctx.plan.features.includes('teleprompter'),
  };
}

const createProductSchema = z.object({
  name: z.string().trim().min(1, 'Product name required').max(120),
  priceCents: z.number().int().min(0).max(10_000_000),
  url: z.string().trim().url('Enter a valid product URL'),
});

export async function createProductAction(
  input: z.infer<typeof createProductSchema>
): Promise<ActionResult<ProductDTO>> {
  const ctx = await forWorkspace('cohost');
  const parsed = createProductSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid product' };
  }

  try {
    assertFeatureEnabled(ctx.plan, 'live_sales', 'professional', 'Live Sales Cards');
  } catch (err) {
    if (err instanceof PlanLimitError) {
      return { ok: false, error: err.message, code: err.code, requiredPlan: err.requiredPlan };
    }
    throw err;
  }

  const db = getDb();
  const [created] = await db
    .insert(products)
    .values({
      workspaceId: ctx.workspaceId,
      name: parsed.data.name,
      priceCents: parsed.data.priceCents,
      url: parsed.data.url,
    })
    .returning();

  return {
    ok: true,
    data: {
      id: created!.id,
      name: created!.name,
      priceCents: created!.priceCents,
      currency: created!.currency,
      url: created!.url,
    },
  };
}

export async function deleteProductAction(id: string): Promise<ActionResult> {
  const ctx = await forWorkspace('cohost');
  const db = getDb();
  await db
    .delete(products)
    .where(and(eq(products.id, id), eq(products.workspaceId, ctx.workspaceId)));
  return { ok: true };
}
