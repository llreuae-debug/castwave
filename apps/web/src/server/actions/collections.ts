'use server';

import crypto from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { and, asc, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import {
  collectionItems,
  collections,
  getDb,
  hostedVideos,
} from '@castwave/db';
import { forWorkspace } from '@/server/db';

export interface CollectionItemDTO {
  id: string;
  videoId: string;
  position: number;
  title: string;
  visibility: string;
  hasPassword: boolean;
  emailGate: boolean;
}

export interface CollectionDTO {
  id: string;
  workspaceId: string;
  name: string;
  layout: 'playlist' | 'gallery' | 'grid' | 'catalog';
  embedToken: string;
  theme: Record<string, unknown>;
  items: CollectionItemDTO[];
  createdAt: string;
}

const createCollectionSchema = z.object({
  name: z.string().trim().min(1).max(120),
  layout: z.enum(['playlist', 'gallery', 'grid', 'catalog']).default('playlist'),
  accentColor: z.string().max(32).optional(),
});

const updateCollectionSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(1).max(120),
  layout: z.enum(['playlist', 'gallery', 'grid', 'catalog']),
  theme: z.record(z.unknown()).optional(),
});

export async function listCollectionsAction(): Promise<CollectionDTO[]> {
  const ctx = await forWorkspace('cohost');
  const db = getDb();

  const cols = await db
    .select()
    .from(collections)
    .where(eq(collections.workspaceId, ctx.workspaceId))
    .orderBy(desc(collections.createdAt));

  if (cols.length === 0) return [];

  const allItems = await db
    .select({
      item: collectionItems,
      title: hostedVideos.title,
      visibility: hostedVideos.visibility,
      passwordHash: hostedVideos.passwordHash,
      emailGate: hostedVideos.emailGate,
    })
    .from(collectionItems)
    .innerJoin(hostedVideos, eq(collectionItems.videoId, hostedVideos.id))
    .where(eq(hostedVideos.workspaceId, ctx.workspaceId))
    .orderBy(asc(collectionItems.position));

  const byCol = new Map<string, CollectionItemDTO[]>();
  for (const row of allItems) {
    const list = byCol.get(row.item.collectionId) ?? [];
    list.push({
      id: row.item.id,
      videoId: row.item.videoId,
      position: row.item.position,
      title: row.title,
      visibility: row.visibility,
      hasPassword: Boolean(row.passwordHash),
      emailGate: row.emailGate,
    });
    byCol.set(row.item.collectionId, list);
  }

  return cols.map((c) => ({
    id: c.id,
    workspaceId: c.workspaceId,
    name: c.name,
    layout: c.layout as CollectionDTO['layout'],
    embedToken: c.embedToken,
    theme: (c.theme as Record<string, unknown>) ?? {},
    items: byCol.get(c.id) ?? [],
    createdAt: c.createdAt.toISOString(),
  }));
}

export async function createCollectionAction(raw: unknown) {
  const ctx = await forWorkspace('admin');
  const input = createCollectionSchema.parse(raw);
  const db = getDb();

  const embedToken = `col_${crypto.randomBytes(10).toString('hex')}`;
  const [created] = await db
    .insert(collections)
    .values({
      workspaceId: ctx.workspaceId,
      name: input.name,
      layout: input.layout,
      embedToken,
      theme: input.accentColor ? { accentColor: input.accentColor } : {},
    })
    .returning();

  if (!created) throw new Error('Failed to create collection');
  revalidatePath('/collections');
  return { id: created.id, embedToken: created.embedToken };
}

export async function updateCollectionAction(raw: unknown) {
  const ctx = await forWorkspace('admin');
  const input = updateCollectionSchema.parse(raw);
  const db = getDb();

  await db
    .update(collections)
    .set({
      name: input.name,
      layout: input.layout,
      ...(input.theme ? { theme: input.theme } : {}),
    })
    .where(and(eq(collections.id, input.id), eq(collections.workspaceId, ctx.workspaceId)));

  revalidatePath('/collections');
  return { ok: true };
}

export async function deleteCollectionAction(id: string) {
  const ctx = await forWorkspace('admin');
  const db = getDb();
  await db
    .delete(collections)
    .where(and(eq(collections.id, id), eq(collections.workspaceId, ctx.workspaceId)));
  revalidatePath('/collections');
  return { ok: true };
}

export async function addCollectionItemAction(collectionId: string, videoId: string) {
  const ctx = await forWorkspace('admin');
  const db = getDb();

  const [col] = await db
    .select({ id: collections.id })
    .from(collections)
    .where(and(eq(collections.id, collectionId), eq(collections.workspaceId, ctx.workspaceId)))
    .limit(1);
  if (!col) throw new Error('Collection not found');

  const [vid] = await db
    .select({ id: hostedVideos.id })
    .from(hostedVideos)
    .where(and(eq(hostedVideos.id, videoId), eq(hostedVideos.workspaceId, ctx.workspaceId)))
    .limit(1);
  if (!vid) throw new Error('Video not found');

  const existing = await db
    .select({ position: collectionItems.position })
    .from(collectionItems)
    .where(eq(collectionItems.collectionId, collectionId))
    .orderBy(desc(collectionItems.position))
    .limit(1);

  const nextPos = (existing[0]?.position ?? -1) + 1;
  await db
    .insert(collectionItems)
    .values({ collectionId, videoId, position: nextPos })
    .onConflictDoNothing();

  revalidatePath('/collections');
  return { ok: true };
}

export async function removeCollectionItemAction(collectionId: string, videoId: string) {
  const ctx = await forWorkspace('admin');
  const db = getDb();

  const [col] = await db
    .select({ id: collections.id })
    .from(collections)
    .where(and(eq(collections.id, collectionId), eq(collections.workspaceId, ctx.workspaceId)))
    .limit(1);
  if (!col) throw new Error('Collection not found');

  await db
    .delete(collectionItems)
    .where(and(eq(collectionItems.collectionId, collectionId), eq(collectionItems.videoId, videoId)));

  revalidatePath('/collections');
  return { ok: true };
}

export async function reorderCollectionAction(collectionId: string, orderedVideoIds: string[]) {
  const ctx = await forWorkspace('admin');
  const db = getDb();

  const [col] = await db
    .select({ id: collections.id })
    .from(collections)
    .where(and(eq(collections.id, collectionId), eq(collections.workspaceId, ctx.workspaceId)))
    .limit(1);
  if (!col) throw new Error('Collection not found');

  // Shift positions to negative space first to avoid unique(collection_id, position) collision
  await db.transaction(async (tx) => {
    for (let i = 0; i < orderedVideoIds.length; i++) {
      const vid = orderedVideoIds[i];
      if (!vid) continue;
      await tx
        .update(collectionItems)
        .set({ position: -(i + 1) })
        .where(
          and(
            eq(collectionItems.collectionId, collectionId),
            eq(collectionItems.videoId, vid)
          )
        );
    }
    for (let i = 0; i < orderedVideoIds.length; i++) {
      const vid = orderedVideoIds[i];
      if (!vid) continue;
      await tx
        .update(collectionItems)
        .set({ position: i })
        .where(
          and(
            eq(collectionItems.collectionId, collectionId),
            eq(collectionItems.videoId, vid)
          )
        );
    }
  });

  revalidatePath('/collections');
  return { ok: true };
}
