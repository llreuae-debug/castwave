'use server';

import { and, asc, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { banners, chatMessages, streams, studioSetups } from '@castwave/db';
import { forWorkspace, getDb } from '@/server/db';
import type { ActionResult } from './auth';

const updateSetupSchema = z.object({
  setupId: z.string().uuid(),
  brandColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Use a valid hex color like #4f46e5'),
  font: z.string().trim().min(1).max(60),
  stylePreset: z.enum(['bubble', 'retro', 'minimal', 'glow', 'classic', 'futuristic']),
  showNames: z.boolean(),
});

const createBannerSchema = z.object({
  setupId: z.string().uuid(),
  kind: z.enum(['banner', 'ticker']),
  text: z.string().trim().min(1).max(500),
});

export async function updateStudioSetupAction(
  input: z.infer<typeof updateSetupSchema>
): Promise<ActionResult> {
  const ctx = await forWorkspace('cohost');
  const parsed = updateSetupSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid setup' };

  const db = getDb();
  await db
    .update(studioSetups)
    .set({
      brandColor: parsed.data.brandColor,
      font: parsed.data.font,
      stylePreset: parsed.data.stylePreset,
      showNames: parsed.data.showNames,
    })
    .where(
      and(eq(studioSetups.id, parsed.data.setupId), eq(studioSetups.workspaceId, ctx.workspaceId))
    );

  return { ok: true };
}

export async function listBannersAction(setupId: string) {
  const ctx = await forWorkspace('cohost');
  const db = getDb();

  const [setup] = await db
    .select({ id: studioSetups.id })
    .from(studioSetups)
    .where(and(eq(studioSetups.id, setupId), eq(studioSetups.workspaceId, ctx.workspaceId)))
    .limit(1);

  if (!setup) return [];

  const rows = await db
    .select()
    .from(banners)
    .where(eq(banners.setupId, setup.id))
    .orderBy(asc(banners.position), desc(banners.createdAt));

  return rows.map((b) => ({
    id: b.id,
    kind: b.kind as 'banner' | 'ticker',
    text: b.text,
  }));
}

export async function createBannerAction(
  input: z.infer<typeof createBannerSchema>
): Promise<ActionResult<{ id: string; kind: 'banner' | 'ticker'; text: string }>> {
  const ctx = await forWorkspace('cohost');
  const parsed = createBannerSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid banner' };

  const db = getDb();
  const [setup] = await db
    .select({ id: studioSetups.id })
    .from(studioSetups)
    .where(
      and(eq(studioSetups.id, parsed.data.setupId), eq(studioSetups.workspaceId, ctx.workspaceId))
    )
    .limit(1);

  if (!setup) return { ok: false, error: 'Studio setup not found' };

  const [created] = await db
    .insert(banners)
    .values({
      setupId: setup.id,
      kind: parsed.data.kind,
      text: parsed.data.text,
    })
    .returning();

  return {
    ok: true,
    data: {
      id: created!.id,
      kind: created!.kind as 'banner' | 'ticker',
      text: created!.text,
    },
  };
}

export async function deleteBannerAction(id: string): Promise<ActionResult> {
  const ctx = await forWorkspace('cohost');
  const db = getDb();

  const [b] = await db
    .select({ id: banners.id, workspaceId: studioSetups.workspaceId })
    .from(banners)
    .innerJoin(studioSetups, eq(banners.setupId, studioSetups.id))
    .where(and(eq(banners.id, id), eq(studioSetups.workspaceId, ctx.workspaceId)))
    .limit(1);

  if (!b) return { ok: false, error: 'Banner not found' };
  await db.delete(banners).where(eq(banners.id, b.id));
  return { ok: true };
}

export async function listStreamChatAction(streamId: string) {
  const ctx = await forWorkspace('cohost');
  const db = getDb();

  const [s] = await db
    .select({ id: streams.id })
    .from(streams)
    .where(and(eq(streams.id, streamId), eq(streams.workspaceId, ctx.workspaceId)))
    .limit(1);

  if (!s) return [];

  const rows = await db
    .select()
    .from(chatMessages)
    .where(eq(chatMessages.streamId, s.id))
    .orderBy(asc(chatMessages.sentAt))
    .limit(100);

  return rows.map((m) => ({
    id: m.id,
    platform: m.platform,
    authorName: m.authorName,
    body: m.body,
    isPrivate: m.isPrivate,
    shownOnScreenAt: m.shownOnScreenAt ? m.shownOnScreenAt.toISOString() : null,
    sentAt: m.sentAt.toISOString(),
  }));
}

export async function sendPrivateChatAction(input: {
  streamId: string;
  text: string;
}): Promise<ActionResult> {
  const ctx = await forWorkspace('cohost');
  const parsed = z
    .object({ streamId: z.string().uuid(), text: z.string().trim().min(1).max(1000) })
    .safeParse(input);
  if (!parsed.success) return { ok: false, error: 'Message cannot be empty' };

  const db = getDb();
  const [s] = await db
    .select({ id: streams.id })
    .from(streams)
    .where(and(eq(streams.id, parsed.data.streamId), eq(streams.workspaceId, ctx.workspaceId)))
    .limit(1);

  if (!s) return { ok: false, error: 'Stream not found' };

  await db.insert(chatMessages).values({
    streamId: s.id,
    platform: 'studio',
    authorName: ctx.user.name || ctx.user.email.split('@')[0] || 'Host',
    body: parsed.data.text,
    isPrivate: true,
    senderUserId: ctx.user.id,
    sentAt: new Date(),
  });

  return { ok: true };
}

export async function markChatShownAction(messageId: string): Promise<ActionResult> {
  const ctx = await forWorkspace('cohost');
  const db = getDb();

  const [m] = await db
    .select({ id: chatMessages.id })
    .from(chatMessages)
    .innerJoin(streams, eq(chatMessages.streamId, streams.id))
    .where(and(eq(chatMessages.id, messageId), eq(streams.workspaceId, ctx.workspaceId)))
    .limit(1);

  if (!m) return { ok: false, error: 'Message not found' };

  await db
    .update(chatMessages)
    .set({ shownOnScreenAt: new Date() })
    .where(eq(chatMessages.id, m.id));

  return { ok: true };
}
