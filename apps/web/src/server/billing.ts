import Stripe from 'stripe';
import { and, eq } from 'drizzle-orm';
import {
  getDb,
  notifications,
  plans,
  stripeEvents,
  workspaceAddons,
  workspaces,
} from '@castwave/db';
import type { AddonKind, PlanCode } from '@castwave/shared';

export interface AddonCatalogItem {
  kind: AddonKind;
  name: string;
  description: string;
  priceMonthCents: number;
  envPriceKey: string;
}

export const ADDON_CATALOG: AddonCatalogItem[] = [
  {
    kind: 'destinations_5',
    name: '+5 Destinations',
    description: 'Add 5 extra simultaneous streaming destinations.',
    priceMonthCents: 1000,
    envPriceKey: 'STRIPE_PRICE_ADDON_DESTINATIONS_5',
  },
  {
    kind: 'seats_2',
    name: '+2 Team Seats',
    description: 'Invite 2 additional team members to your workspace.',
    priceMonthCents: 1000,
    envPriceKey: 'STRIPE_PRICE_ADDON_SEATS_2',
  },
  {
    kind: 'storage_10gb',
    name: '+10 GB Storage',
    description: 'Expand your pre-recorded media and recordings library.',
    priceMonthCents: 1000,
    envPriceKey: 'STRIPE_PRICE_ADDON_STORAGE_10GB',
  },
  {
    kind: 'bandwidth_1tb',
    name: '+1 TB Bandwidth',
    description: 'Add 1 TB of monthly multistream egress bandwidth.',
    priceMonthCents: 1000,
    envPriceKey: 'STRIPE_PRICE_ADDON_BANDWIDTH_1TB',
  },
  {
    kind: 'stream_24x7',
    name: '24/7 Continuous Stream',
    description: 'Unlock continuous 24/7 looping streams.',
    priceMonthCents: 3000,
    envPriceKey: 'STRIPE_PRICE_ADDON_STREAM_24X7',
  },
];

let stripeClient: Stripe | null = null;

export function isStripeConfigured(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY);
}

export function getStripeClient(): Stripe {
  if (!process.env.STRIPE_SECRET_KEY) {
    throw new Error('STRIPE_SECRET_KEY is not configured');
  }
  if (!stripeClient) {
    stripeClient = new Stripe(process.env.STRIPE_SECRET_KEY);
  }
  return stripeClient;
}

export interface MinimalStripeEvent {
  id: string;
  type: string;
  data: {
    object: Record<string, unknown>;
  };
}

function mapStripeStatus(
  raw: string | undefined
): 'none' | 'active' | 'trialing' | 'past_due' | 'paused' | 'canceled' {
  switch (raw) {
    case 'active':
      return 'active';
    case 'trialing':
      return 'trialing';
    case 'past_due':
    case 'unpaid':
      return 'past_due';
    case 'paused':
      return 'paused';
    case 'canceled':
    case 'incomplete_expired':
      return 'canceled';
    default:
      return 'none';
  }
}

/**
 * Idempotently processes a Stripe webhook event using `stripe_events` deduplication.
 * Replaying an already-processed event ID is a safe no-op.
 */
export async function processStripeWebhookEvent(
  event: MinimalStripeEvent
): Promise<{ duplicate: boolean; handled: boolean }> {
  const db = getDb();

  return db.transaction(async (tx) => {
    const inserted = await tx
      .insert(stripeEvents)
      .values({
        id: event.id,
        type: event.type,
        processedAt: new Date(),
      })
      .onConflictDoNothing({ target: stripeEvents.id })
      .returning({ id: stripeEvents.id });

    if (inserted.length === 0) {
      return { duplicate: true, handled: false };
    }

    const obj = event.data.object;

    if (event.type === 'checkout.session.completed') {
      const metadata = (obj.metadata ?? {}) as Record<string, string | undefined>;
      const workspaceId = metadata.workspaceId;
      if (!workspaceId) return { duplicate: false, handled: false };

      const customerId = typeof obj.customer === 'string' ? obj.customer : undefined;
      const subscriptionId = typeof obj.subscription === 'string' ? obj.subscription : undefined;

      if (metadata.addonKind) {
        const kind = metadata.addonKind as AddonKind;
        const qty = Math.max(1, Number(metadata.addonQty ?? 1));
        await tx
          .insert(workspaceAddons)
          .values({
            workspaceId,
            kind,
            quantity: qty,
          })
          .onConflictDoUpdate({
            target: [workspaceAddons.workspaceId, workspaceAddons.kind],
            set: { quantity: qty },
          });

        if (customerId) {
          await tx
            .update(workspaces)
            .set({ stripeCustomerId: customerId })
            .where(eq(workspaces.id, workspaceId));
        }
        return { duplicate: false, handled: true };
      }

      const planCode = metadata.planCode as PlanCode | undefined;
      const billingPeriod = (metadata.billingPeriod as 'month' | 'year' | undefined) ?? 'month';

      if (planCode) {
        await tx
          .update(workspaces)
          .set({
            planCode,
            billingPeriod,
            subscriptionStatus: 'active',
            cancelAtPeriodEnd: false,
            ...(customerId ? { stripeCustomerId: customerId } : {}),
            ...(subscriptionId ? { stripeSubscriptionId: subscriptionId } : {}),
          })
          .where(eq(workspaces.id, workspaceId));
        return { duplicate: false, handled: true };
      }
    }

    if (
      event.type === 'customer.subscription.created' ||
      event.type === 'customer.subscription.updated'
    ) {
      const subscriptionId = typeof obj.id === 'string' ? obj.id : undefined;
      const customerId = typeof obj.customer === 'string' ? obj.customer : undefined;
      const metadata = (obj.metadata ?? {}) as Record<string, string | undefined>;
      const status = mapStripeStatus(typeof obj.status === 'string' ? obj.status : undefined);
      const cancelAtPeriodEnd = Boolean(obj.cancel_at_period_end);
      const periodEndSec =
        typeof obj.current_period_end === 'number' ? obj.current_period_end : undefined;

      let targetWsId = metadata.workspaceId;
      if (!targetWsId && subscriptionId) {
        const [ws] = await tx
          .select({ id: workspaces.id })
          .from(workspaces)
          .where(eq(workspaces.stripeSubscriptionId, subscriptionId))
          .limit(1);
        targetWsId = ws?.id;
      }
      if (!targetWsId && customerId) {
        const [ws] = await tx
          .select({ id: workspaces.id })
          .from(workspaces)
          .where(eq(workspaces.stripeCustomerId, customerId))
          .limit(1);
        targetWsId = ws?.id;
      }

      if (!targetWsId) return { duplicate: false, handled: false };

      let resolvedPlan = metadata.planCode as PlanCode | undefined;
      if (!resolvedPlan) {
        const items = (obj.items as { data?: Array<{ price?: { id?: string } }> } | undefined)?.data;
        const firstPriceId = items?.[0]?.price?.id;
        if (firstPriceId) {
          const allPlans = await tx.select().from(plans);
          const matched = allPlans.find(
            (p) => p.stripePriceMonth === firstPriceId || p.stripePriceYear === firstPriceId
          );
          if (matched) resolvedPlan = matched.code as PlanCode;
        }
      }

      await tx
        .update(workspaces)
        .set({
          subscriptionStatus: status,
          cancelAtPeriodEnd,
          ...(resolvedPlan ? { planCode: resolvedPlan } : {}),
          ...(subscriptionId ? { stripeSubscriptionId: subscriptionId } : {}),
          ...(customerId ? { stripeCustomerId: customerId } : {}),
          ...(periodEndSec ? { currentPeriodEnd: new Date(periodEndSec * 1000) } : {}),
        })
        .where(eq(workspaces.id, targetWsId));

      return { duplicate: false, handled: true };
    }

    if (event.type === 'customer.subscription.deleted') {
      const subscriptionId = typeof obj.id === 'string' ? obj.id : undefined;
      const customerId = typeof obj.customer === 'string' ? obj.customer : undefined;

      const [ws] = subscriptionId
        ? await tx
            .select({ id: workspaces.id })
            .from(workspaces)
            .where(eq(workspaces.stripeSubscriptionId, subscriptionId))
            .limit(1)
        : customerId
          ? await tx
              .select({ id: workspaces.id })
              .from(workspaces)
              .where(eq(workspaces.stripeCustomerId, customerId))
              .limit(1)
          : [];

      if (!ws) return { duplicate: false, handled: false };

      await tx
        .update(workspaces)
        .set({
          planCode: 'free',
          billingPeriod: null,
          subscriptionStatus: 'canceled',
          stripeSubscriptionId: null,
          cancelAtPeriodEnd: false,
        })
        .where(eq(workspaces.id, ws.id));

      await tx.delete(workspaceAddons).where(eq(workspaceAddons.workspaceId, ws.id));
      return { duplicate: false, handled: true };
    }

    if (event.type === 'invoice.payment_failed') {
      const customerId = typeof obj.customer === 'string' ? obj.customer : undefined;
      if (!customerId) return { duplicate: false, handled: false };

      const [ws] = await tx
        .select({ id: workspaces.id })
        .from(workspaces)
        .where(eq(workspaces.stripeCustomerId, customerId))
        .limit(1);

      if (!ws) return { duplicate: false, handled: false };

      await tx
        .update(workspaces)
        .set({ subscriptionStatus: 'past_due' })
        .where(and(eq(workspaces.id, ws.id)));

      await tx.insert(notifications).values({
        workspaceId: ws.id,
        userId: null,
        kind: 'payment_failed',
        data: {
          title: 'Payment failed',
          message:
            'We could not process your latest subscription payment. Please update your card in Billing.',
        },
      });

      return { duplicate: false, handled: true };
    }

    return { duplicate: false, handled: false };
  });
}
