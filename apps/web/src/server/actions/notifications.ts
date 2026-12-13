'use server';

import { and, desc, eq, isNull, or } from 'drizzle-orm';
import { notifications } from '@castwave/db';
import { forWorkspace, getDb } from '@/server/db';

export interface NotificationDTO {
  id: string;
  kind: string;
  data: Record<string, unknown>;
  readAt: string | null;
  createdAt: string;
}

export async function listNotificationsAction(): Promise<NotificationDTO[]> {
  const ctx = await forWorkspace('cohost');
  const db = getDb();

  const rows = await db
    .select()
    .from(notifications)
    .where(
      and(
        eq(notifications.workspaceId, ctx.workspaceId),
        or(isNull(notifications.userId), eq(notifications.userId, ctx.user.id))
      )
    )
    .orderBy(desc(notifications.createdAt))
    .limit(25);

  return rows.map((r) => ({
    id: r.id,
    kind: r.kind,
    data: (r.data ?? {}) as Record<string, unknown>,
    readAt: r.readAt ? r.readAt.toISOString() : null,
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function markNotificationReadAction(id: string): Promise<void> {
  const ctx = await forWorkspace('cohost');
  const db = getDb();
  await db
    .update(notifications)
    .set({ readAt: new Date() })
    .where(and(eq(notifications.id, id), eq(notifications.workspaceId, ctx.workspaceId)));
}

export async function markAllNotificationsReadAction(): Promise<void> {
  const ctx = await forWorkspace('cohost');
  const db = getDb();
  await db
    .update(notifications)
    .set({ readAt: new Date() })
    .where(and(eq(notifications.workspaceId, ctx.workspaceId), isNull(notifications.readAt)));
}
