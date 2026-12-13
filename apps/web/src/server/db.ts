import { cookies } from 'next/headers';
import { and, eq, sql } from 'drizzle-orm';
import {
  getDb,
  memberships,
  plans,
  workspaceAddons,
  workspaces,
} from '@castwave/db';
import {
  ForbiddenError,
  getEffectivePlan,
  type AddonKind,
  type EffectivePlan,
  type PlanCode,
} from '@castwave/shared';
import { requireUser, type AuthUser } from './auth';

export type WorkspaceRole = 'cohost' | 'admin' | 'owner';

const ROLE_RANK: Record<WorkspaceRole, number> = {
  cohost: 1,
  admin: 2,
  owner: 3,
};

function rank(role: string): number {
  return ROLE_RANK[role as WorkspaceRole] ?? 0;
}

export interface WorkspaceContext {
  user: AuthUser;
  workspaceId: string;
  role: WorkspaceRole;
  plan: EffectivePlan;
  storageUsedBytes: number;
}

async function resolveActiveWorkspaceId(user: AuthUser): Promise<string | null> {
  const cookieStore = await cookies();
  const cookieWs = cookieStore.get('cw_workspace_id')?.value;
  if (cookieWs) return cookieWs;
  return user.defaultWorkspaceId;
}

export async function forWorkspace(
  minRole: WorkspaceRole = 'cohost'
): Promise<WorkspaceContext> {
  const user = await requireUser();
  const db = getDb();

  let workspaceId = await resolveActiveWorkspaceId(user);
  if (!workspaceId) {
    const [first] = await db
      .select({ workspaceId: memberships.workspaceId })
      .from(memberships)
      .where(eq(memberships.userId, user.id))
      .limit(1);
    workspaceId = first?.workspaceId ?? null;
  }

  if (!workspaceId) {
    throw new ForbiddenError('No workspace found for user');
  }

  const [m] = await db
    .select()
    .from(memberships)
    .where(and(eq(memberships.userId, user.id), eq(memberships.workspaceId, workspaceId)))
    .limit(1);

  if (!m || rank(m.role) < rank(minRole)) {
    throw new ForbiddenError('Insufficient workspace permissions');
  }

  const [ws] = await db
    .select()
    .from(workspaces)
    .where(eq(workspaces.id, workspaceId))
    .limit(1);

  if (!ws) {
    throw new ForbiddenError('Workspace not found');
  }

  const [planRow] = await db
    .select()
    .from(plans)
    .where(eq(plans.code, ws.planCode))
    .limit(1);

  if (!planRow) {
    throw new Error(`Plan ${ws.planCode} missing from database`);
  }

  const addonRows = await db
    .select()
    .from(workspaceAddons)
    .where(eq(workspaceAddons.workspaceId, workspaceId));

  const effectivePlan = getEffectivePlan(
    {
      code: planRow.code as PlanCode,
      name: planRow.name,
      priceMonthCents: planRow.priceMonthCents,
      priceYearCents: planRow.priceYearCents,
      maxDestinations: planRow.maxDestinations,
      maxHeight: planRow.maxHeight,
      seats: planRow.seats,
      storageBytes: planRow.storageBytes,
      bandwidthBytesMonth: planRow.bandwidthBytesMonth,
      prerecordedMaxSeconds: planRow.prerecordedMaxSeconds,
      liveSessionMaxSeconds: planRow.liveSessionMaxSeconds,
      streamKeys: planRow.streamKeys,
      studioGuests: planRow.studioGuests,
      scheduledCap: planRow.scheduledCap,
      scheduleAheadDays: planRow.scheduleAheadDays,
      allowedIngest: planRow.allowedIngest,
      features: planRow.features,
    },
    addonRows.map((a) => ({ kind: a.kind as AddonKind, quantity: a.quantity }))
  );

  return {
    user,
    workspaceId: m.workspaceId,
    role: m.role as WorkspaceRole,
    plan: effectivePlan,
    storageUsedBytes: ws.storageUsedBytes,
  };
}

export async function withWorkspaceLock<T>(
  workspaceId: string,
  fn: (tx: Parameters<Parameters<ReturnType<typeof getDb>['transaction']>[0]>[0]) => Promise<T>
): Promise<T> {
  const db = getDb();
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${workspaceId}))`);
    return fn(tx);
  });
}

export { getDb };
