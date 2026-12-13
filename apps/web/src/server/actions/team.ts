'use server';

import crypto from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { and, count, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { invitations, memberships, notifications, users } from '@castwave/db';
import { assertSeatSlot, PlanLimitError, sendEmail } from '@castwave/shared';
import { forWorkspace, getDb, withWorkspaceLock } from '@/server/db';
import { getOptionalUser } from '@/server/auth';
import type { ActionResult } from './auth';

const inviteSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  role: z.enum(['admin', 'cohost']),
});

export async function getTeamAction() {
  const ctx = await forWorkspace('cohost');
  const db = getDb();

  const [memberRows, inviteRows] = await Promise.all([
    db
      .select({
        id: memberships.id,
        userId: memberships.userId,
        role: memberships.role,
        email: users.email,
        name: users.name,
        createdAt: memberships.createdAt,
      })
      .from(memberships)
      .innerJoin(users, eq(memberships.userId, users.id))
      .where(eq(memberships.workspaceId, ctx.workspaceId))
      .orderBy(desc(memberships.createdAt)),
    db
      .select()
      .from(invitations)
      .where(and(eq(invitations.workspaceId, ctx.workspaceId), eq(invitations.status, 'pending')))
      .orderBy(desc(invitations.createdAt)),
  ]);

  return {
    members: memberRows.map((m) => ({
      id: m.id,
      userId: m.userId,
      role: m.role,
      email: m.email,
      name: m.name,
      createdAt: m.createdAt.toISOString(),
    })),
    invites: inviteRows.map((i) => ({
      id: i.id,
      email: i.email,
      role: i.role,
      expiresAt: i.expiresAt.toISOString(),
    })),
    maxSeats: ctx.plan.seats,
    planName: ctx.plan.name,
    currentUserRole: ctx.role,
    currentUserId: ctx.user.id,
  };
}

export async function inviteMemberAction(
  input: z.infer<typeof inviteSchema>
): Promise<ActionResult<{ inviteUrl: string }>> {
  const ctx = await forWorkspace('admin');
  const parsed = inviteSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid invite' };
  }

  const normalizedEmail = parsed.data.email.toLowerCase();

  try {
    const rawToken = crypto.randomBytes(24).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

    await withWorkspaceLock(ctx.workspaceId, async (tx) => {
      const [memberCount] = await tx
        .select({ value: count() })
        .from(memberships)
        .where(eq(memberships.workspaceId, ctx.workspaceId));

      const [pendingCount] = await tx
        .select({ value: count() })
        .from(invitations)
        .where(and(eq(invitations.workspaceId, ctx.workspaceId), eq(invitations.status, 'pending')));

      assertSeatSlot(ctx.plan, Number(memberCount?.value ?? 0) + Number(pendingCount?.value ?? 0));

      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
      await tx.insert(invitations).values({
        workspaceId: ctx.workspaceId,
        email: normalizedEmail,
        role: parsed.data.role,
        tokenHash,
        invitedBy: ctx.user.id,
        status: 'pending',
        expiresAt,
      });
    });

    const appUrl = process.env.APP_URL || 'http://localhost:3000';
    const inviteUrl = `${appUrl}/invite/${rawToken}`;

    await sendEmail({
      to: normalizedEmail,
      subject: `You're invited to join a Castwave workspace`,
      html: `<p>You have been invited as <strong>${parsed.data.role}</strong>.</p><p><a href="${inviteUrl}">Accept Invitation</a></p>`,
    });

    revalidatePath('/team');
    return { ok: true, data: { inviteUrl } };
  } catch (err) {
    if (err instanceof PlanLimitError) {
      return { ok: false, error: err.message, code: err.code, requiredPlan: err.requiredPlan };
    }
    return { ok: false, error: 'An active invite for this email already exists or failed to save.' };
  }
}

export async function revokeInviteAction(inviteId: string): Promise<ActionResult> {
  const ctx = await forWorkspace('admin');
  const db = getDb();
  await db
    .update(invitations)
    .set({ status: 'revoked' })
    .where(and(eq(invitations.id, inviteId), eq(invitations.workspaceId, ctx.workspaceId)));
  revalidatePath('/team');
  return { ok: true };
}

export async function removeMemberAction(membershipId: string): Promise<ActionResult> {
  const ctx = await forWorkspace('admin');
  const db = getDb();
  const [target] = await db
    .select()
    .from(memberships)
    .where(and(eq(memberships.id, membershipId), eq(memberships.workspaceId, ctx.workspaceId)))
    .limit(1);

  if (!target) return { ok: false, error: 'Member not found' };
  if (target.role === 'owner') return { ok: false, error: 'Cannot remove the workspace owner.' };

  await db.delete(memberships).where(eq(memberships.id, target.id));
  revalidatePath('/team');
  return { ok: true };
}

export async function acceptInviteAction(rawToken: string): Promise<ActionResult> {
  const user = await getOptionalUser();
  if (!user) return { ok: false, error: 'Please sign in first to accept this invitation.' };

  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
  const db = getDb();

  const [inv] = await db
    .select()
    .from(invitations)
    .where(and(eq(invitations.tokenHash, tokenHash), eq(invitations.status, 'pending')))
    .limit(1);

  if (!inv || inv.expiresAt < new Date()) {
    return { ok: false, error: 'This invitation is invalid or has expired.' };
  }

  await db.transaction(async (tx) => {
    await tx
      .insert(memberships)
      .values({
        workspaceId: inv.workspaceId,
        userId: user.id,
        role: inv.role,
      })
      .onConflictDoNothing();

    await tx
      .update(invitations)
      .set({ status: 'accepted' })
      .where(eq(invitations.id, inv.id));

    await tx.insert(notifications).values({
      workspaceId: inv.workspaceId,
      userId: null,
      kind: 'invite_accepted',
      data: {
        title: 'Teammate joined',
        message: `${user.email} accepted their ${inv.role} invitation.`,
      },
    });
  });

  revalidatePath('/team');
  return { ok: true };
}
