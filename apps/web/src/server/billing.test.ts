import { describe, expect, it, beforeAll, afterAll } from 'vitest';
import { eq } from 'drizzle-orm';
import {
  getDb,
  notifications,
  plans,
  stripeEvents,
  users,
  workspaceAddons,
  workspaces,
} from '@castwave/db';
import {
  assertDestinationSlot,
  getEffectivePlan,
  type AddonKind,
  type PlanCode,
} from '@castwave/shared';
import { ensureUserProvisioned } from './auth';
import { processStripeWebhookEvent } from './billing';

const hasDb = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDb)('Stripe billing webhooks & idempotency', () => {
  let userId = '';
  let workspaceId = '';
  const createdEventIds: string[] = [];

  beforeAll(async () => {
    const email = `m4-billing-${Date.now()}@example.com`;
    const u = await ensureUserProvisioned({ email, name: 'Billing Tester' });
    userId = u.id;
    workspaceId = u.defaultWorkspaceId!;
  });

  afterAll(async () => {
    const db = getDb();
    for (const evtId of createdEventIds) {
      await db.delete(stripeEvents).where(eq(stripeEvents.id, evtId));
    }
    if (workspaceId) {
      await db.delete(workspaces).where(eq(workspaces.id, workspaceId));
      await db.delete(users).where(eq(users.id, userId));
    }
  });

  it('upgrades plan on checkout.session.completed, lifts destination limit, and deduplicates replay', async () => {
    const db = getDb();
    const evtId = `evt_test_checkout_${Date.now()}`;
    createdEventIds.push(evtId);

    const event = {
      id: evtId,
      type: 'checkout.session.completed',
      data: {
        object: {
          customer: `cus_test_${Date.now()}`,
          subscription: `sub_test_${Date.now()}`,
          metadata: {
            workspaceId,
            planCode: 'basic',
            billingPeriod: 'month',
          },
        },
      },
    };

    const first = await processStripeWebhookEvent(event);
    expect(first).toEqual({ duplicate: false, handled: true });

    // Replaying the exact same webhook event must be a harmless no-op
    const replay = await processStripeWebhookEvent(event);
    expect(replay).toEqual({ duplicate: true, handled: false });

    const [ws] = await db.select().from(workspaces).where(eq(workspaces.id, workspaceId));
    expect(ws?.planCode).toBe('basic');
    expect(ws?.subscriptionStatus).toBe('active');

    const [planRow] = await db.select().from(plans).where(eq(plans.code, ws!.planCode));
    const eff = getEffectivePlan({
      code: planRow!.code as PlanCode,
      name: planRow!.name,
      priceMonthCents: planRow!.priceMonthCents,
      priceYearCents: planRow!.priceYearCents,
      maxDestinations: planRow!.maxDestinations,
      maxHeight: planRow!.maxHeight,
      seats: planRow!.seats,
      storageBytes: planRow!.storageBytes,
      bandwidthBytesMonth: planRow!.bandwidthBytesMonth,
      prerecordedMaxSeconds: planRow!.prerecordedMaxSeconds,
      liveSessionMaxSeconds: planRow!.liveSessionMaxSeconds,
      streamKeys: planRow!.streamKeys,
      studioGuests: planRow!.studioGuests,
      scheduledCap: planRow!.scheduledCap,
      scheduleAheadDays: planRow!.scheduleAheadDays,
      allowedIngest: planRow!.allowedIngest,
      features: planRow!.features,
    });

    // Basic allows 5 destinations (lifted from Free's 2)
    expect(() => assertDestinationSlot(eff, 4)).not.toThrow();

    // Grant +5 destinations add-on via webhook
    const addonEvtId = `evt_test_addon_${Date.now()}`;
    createdEventIds.push(addonEvtId);
    await processStripeWebhookEvent({
      id: addonEvtId,
      type: 'checkout.session.completed',
      data: {
        object: {
          customer: ws!.stripeCustomerId,
          metadata: {
            workspaceId,
            addonKind: 'destinations_5',
            addonQty: '1',
          },
        },
      },
    });

    const addons = await db
      .select()
      .from(workspaceAddons)
      .where(eq(workspaceAddons.workspaceId, workspaceId));
    const effWithAddon = getEffectivePlan(
      eff,
      addons.map((a) => ({ kind: a.kind as AddonKind, quantity: a.quantity }))
    );
    expect(effWithAddon.maxDestinations).toBe(10);

    // Payment failed -> past_due + notification
    const failEvtId = `evt_test_fail_${Date.now()}`;
    createdEventIds.push(failEvtId);
    await processStripeWebhookEvent({
      id: failEvtId,
      type: 'invoice.payment_failed',
      data: { object: { customer: ws!.stripeCustomerId } },
    });

    const [wsAfterFail] = await db.select().from(workspaces).where(eq(workspaces.id, workspaceId));
    expect(wsAfterFail?.subscriptionStatus).toBe('past_due');
    const notifs = await db
      .select()
      .from(notifications)
      .where(eq(notifications.workspaceId, workspaceId));
    expect(notifs.some((n) => n.kind === 'payment_failed')).toBe(true);

    // Subscription deleted -> downgraded to free and add-ons cleared
    const delEvtId = `evt_test_del_${Date.now()}`;
    createdEventIds.push(delEvtId);
    await processStripeWebhookEvent({
      id: delEvtId,
      type: 'customer.subscription.deleted',
      data: { object: { id: ws!.stripeSubscriptionId, customer: ws!.stripeCustomerId } },
    });

    const [wsAfterDel] = await db.select().from(workspaces).where(eq(workspaces.id, workspaceId));
    expect(wsAfterDel?.planCode).toBe('free');
    expect(wsAfterDel?.subscriptionStatus).toBe('canceled');
  });
});
