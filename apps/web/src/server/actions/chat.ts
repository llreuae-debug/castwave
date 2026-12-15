'use server';

import { revalidatePath } from 'next/cache';
import { and, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { chatMessages, getDb, streams } from '@castwave/db';
import { forWorkspace } from '@/server/db';

export interface UnifiedChatMessageDTO {
  id: string;
  streamId: string;
  streamTitle: string;
  platform: string;
  authorName: string;
  body: string;
  shownOnScreenAt: string | null;
  sentAt: string;
}

export interface ChatStreamOptionDTO {
  id: string;
  title: string;
  status: string;
}

export async function listWorkspaceChatAction(): Promise<{
  messages: UnifiedChatMessageDTO[];
  streams: ChatStreamOptionDTO[];
}> {
  const ctx = await forWorkspace('cohost');
  const db = getDb();

  const [streamRows, msgRows] = await Promise.all([
    db
      .select({ id: streams.id, title: streams.title, status: streams.status })
      .from(streams)
      .where(eq(streams.workspaceId, ctx.workspaceId))
      .orderBy(desc(streams.createdAt))
      .limit(20),
    db
      .select({
        id: chatMessages.id,
        streamId: chatMessages.streamId,
        streamTitle: streams.title,
        platform: chatMessages.platform,
        authorName: chatMessages.authorName,
        body: chatMessages.body,
        shownOnScreenAt: chatMessages.shownOnScreenAt,
        sentAt: chatMessages.sentAt,
      })
      .from(chatMessages)
      .innerJoin(streams, eq(chatMessages.streamId, streams.id))
      .where(eq(streams.workspaceId, ctx.workspaceId))
      .orderBy(desc(chatMessages.sentAt))
      .limit(100),
  ]);

  return {
    streams: streamRows,
    messages: msgRows.map((m) => ({
      id: m.id,
      streamId: m.streamId,
      streamTitle: m.streamTitle,
      platform: m.platform,
      authorName: m.authorName,
      body: m.body,
      shownOnScreenAt: m.shownOnScreenAt?.toISOString() ?? null,
      sentAt: m.sentAt.toISOString(),
    })),
  };
}

export async function togglePinChatMessageAction(messageId: string, pin: boolean) {
  const ctx = await forWorkspace('cohost');
  const db = getDb();

  const [msg] = await db
    .select({ id: chatMessages.id })
    .from(chatMessages)
    .innerJoin(streams, eq(chatMessages.streamId, streams.id))
    .where(and(eq(chatMessages.id, messageId), eq(streams.workspaceId, ctx.workspaceId)))
    .limit(1);

  if (!msg) return { ok: false as const };

  await db
    .update(chatMessages)
    .set({ shownOnScreenAt: pin ? new Date() : null })
    .where(eq(chatMessages.id, messageId));

  revalidatePath('/chat');
  return { ok: true as const };
}

export async function hideChatMessageAction(messageId: string) {
  const ctx = await forWorkspace('admin');
  const db = getDb();

  const [msg] = await db
    .select({ id: chatMessages.id })
    .from(chatMessages)
    .innerJoin(streams, eq(chatMessages.streamId, streams.id))
    .where(and(eq(chatMessages.id, messageId), eq(streams.workspaceId, ctx.workspaceId)))
    .limit(1);

  if (!msg) return { ok: false as const };

  await db.delete(chatMessages).where(eq(chatMessages.id, messageId));
  revalidatePath('/chat');
  return { ok: true as const };
}

export async function sendInternalChatReplyAction(raw: {
  streamId: string;
  body: string;
}) {
  const ctx = await forWorkspace('cohost');
  const input = z
    .object({ streamId: z.string().uuid(), body: z.string().trim().min(1).max(500) })
    .parse(raw);

  const db = getDb();
  const [st] = await db
    .select({ id: streams.id, title: streams.title })
    .from(streams)
    .where(and(eq(streams.id, input.streamId), eq(streams.workspaceId, ctx.workspaceId)))
    .limit(1);

  if (!st) return { ok: false as const, error: 'Stream not found' };

  const [inserted] = await db
    .insert(chatMessages)
    .values({
      streamId: st.id,
      platform: 'internal',
      authorName: ctx.user.name || ctx.user.email.split('@')[0] || 'Host',
      senderUserId: ctx.user.id,
      body: input.body,
      sentAt: new Date(),
    })
    .returning();

  revalidatePath('/chat');
  return {
    ok: true as const,
    message: inserted
      ? {
          id: inserted.id,
          streamId: inserted.streamId,
          streamTitle: st.title,
          platform: inserted.platform,
          authorName: inserted.authorName,
          body: inserted.body,
          shownOnScreenAt: inserted.shownOnScreenAt?.toISOString() ?? null,
          sentAt: inserted.sentAt.toISOString(),
        }
      : null,
  };
}
