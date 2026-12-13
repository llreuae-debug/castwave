'use server';

import { and, asc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { plans, usagePeriods, workspaceAddons, workspaces } from '@castwave/db';
import { forWorkspace, getDb } from '@/server/db';
import {
  ADDON_CATALOG,
  getStripeClient,
  isStripeConfigured,
  type AddonCatalogItem,
} from '@/server/billing';
import type { ActionResult } from './auth';

const checkoutSchema = z.object({
  planCode: z.enum(['basic', 'standard', 'professional', 'enterprise']),
  billingPeriod: z.enum(['month', 'year']),
});

const addonCheckoutSchema = z.object({
  kind: z.enum(['destinations_5', 'seats_2', 'storage_10gb', 'bandwidth_1tb', 'stream_24x7']),
  quantity: z.number().int().min(1).max(20),
});

export interface BillingStateDTO {
  stripeConfigured: boolean;
  workspace: {
    id: string;
    name: string;
    planCode: string;
    billingPeriod: string | null;
    subscriptionStatus: string;
    currentPeriodEnd: string | null;
    cancelAtPeriodEnd: boolean;
    hasStripeCustomer: boolean;
    storageUsedBytes: number;
    storageLimitBytes: number;
    egressBytes: number;
    bandwidthLimitBytes: number;
  };
  plans: Array<{
    code: string;
    name: string;
    priceMonthCents: number;
    priceYearCents: number;
    maxDestinations: number;
    maxHeight: number;
    seats: number;
    storageBytes: number;
    bandwidthBytesMonth: number;
    prerecordedMaxSeconds: number;
    liveSessionMaxSeconds: number;
    streamKeys: number;
    studioGuests: number;
    scheduledCap: number | null;
    allowedIngest: string[];
    features: string[];
  }>;
  addons: Array<AddonCatalogItem & { currentQuantity: number }>;
}

export async function getBillingStateAction(): Promise<BillingStateDTO> {
  const ctx = await forWorkspace('cohost');
  const db = getDb();

  const now = new Date();
  const monthStart = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}-01`;

  const [[ws], allPlans, activeAddons, [usage]] = await Promise.all([
    db.select().from(workspaces).where(eq(workspaces.id, ctx.workspaceId)).limit(1),
    db.select().from(plans).orderBy(asc(plans.sort)),
    db.select().from(workspaceAddons).where(eq(workspaceAddons.workspaceId, ctx.workspaceId)),
    db
      .select()
      .from(usagePeriods)
      .where(and(eq(usagePeriods.workspaceId, ctx.workspaceId), eq(usagePeriods.periodStart, monthStart)))
      .limit(1),
  ]);

  const addonQtyByKind = new Map(activeAddons.map((a) => [a.kind, a.quantity]));

  return {
    stripeConfigured: isStripeConfigured(),
    workspace: {
      id: ws!.id,
      name: ws!.name,
      planCode: ws!.planCode,
      billingPeriod: ws!.billingPeriod,
      subscriptionStatus: ws!.subscriptionStatus,
      currentPeriodEnd: ws!.currentPeriodEnd ? ws!.currentPeriodEnd.toISOString() : null,
      cancelAtPeriodEnd: ws!.cancelAtPeriodEnd,
      hasStripeCustomer: Boolean(ws!.stripeCustomerId),
      storageUsedBytes: ws!.storageUsedBytes,
      storageLimitBytes: ctx.plan.storageBytes,
      egressBytes: usage?.egressBytes ?? 0,
      bandwidthLimitBytes: ctx.plan.bandwidthBytesMonth,
    },
    plans: allPlans.map((p) => ({
      code: p.code,
      name: p.name,
      priceMonthCents: p.priceMonthCents,
      priceYearCents: p.priceYearCents,
      maxDestinations: p.maxDestinations,
      maxHeight: p.maxHeight,
      seats: p.seats,
      storageBytes: p.storageBytes,
      bandwidthBytesMonth: p.bandwidthBytesMonth,
      prerecordedMaxSeconds: p.prerecordedMaxSeconds,
      liveSessionMaxSeconds: p.liveSessionMaxSeconds,
      streamKeys: p.streamKeys,
      studioGuests: p.studioGuests,
      scheduledCap: p.scheduledCap,
      allowedIngest: p.allowedIngest,
      features: p.features,
    })),
    addons: ADDON_CATALOG.map((item) => ({
      ...item,
      currentQuantity: addonQtyByKind.get(item.kind) ?? 0,
    })),
  };
}

export async function createCheckoutAction(
  input: z.infer<typeof checkoutSchema>
): Promise<ActionResult<{ url: string }>> {
  const ctx = await forWorkspace('owner');
  const parsed = checkoutSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid plan selection' };
  }

  if (!isStripeConfigured()) {
    return {
      ok: false,
      error:
        'Stripe is not configured yet (set STRIPE_SECRET_KEY in .env.local). You can also switch plans immediately via the Admin Panel for local testing.',
    };
  }

  const db = getDb();
  const [[ws], [plan]] = await Promise.all([
    db.select().from(workspaces).where(eq(workspaces.id, ctx.workspaceId)).limit(1),
    db.select().from(plans).where(eq(plans.code, parsed.data.planCode)).limit(1),
  ]);

  if (!ws || !plan) {
    return { ok: false, error: 'Workspace or plan not found' };
  }

  const stripe = getStripeClient();
  const appUrl = process.env.APP_URL || 'http://localhost:3000';

  let customerId = ws.stripeCustomerId;
  if (!customerId) {
    const customer = await stripe.customers.create({
      email: ctx.user.email,
      name: ws.name,
      metadata: { workspaceId: ws.id },
    });
    customerId = customer.id;
    await db
      .update(workspaces)
      .set({ stripeCustomerId: customerId })
      .where(eq(workspaces.id, ws.id));
  }

  const configuredPriceId =
    parsed.data.billingPeriod === 'year' ? plan.stripePriceYear : plan.stripePriceMonth;
  const unitAmount =
    parsed.data.billingPeriod === 'year' ? plan.priceYearCents : plan.priceMonthCents;

  const session = await stripe.checkout.sessions.create({
    mode: 'subscription',
    customer: customerId,
    line_items: [
      configuredPriceId
        ? { price: configuredPriceId, quantity: 1 }
        : {
            price_data: {
              currency: 'usd',
              unit_amount: unitAmount,
              recurring: { interval: parsed.data.billingPeriod },
              product_data: {
                name: `Castwave ${plan.name} Plan`,
                description: `${plan.maxDestinations} destinations, ${plan.maxHeight}p, ${plan.seats} seat(s)`,
              },
            },
            quantity: 1,
          },
    ],
    metadata: {
      workspaceId: ws.id,
      planCode: plan.code,
      billingPeriod: parsed.data.billingPeriod,
    },
    subscription_data: {
      metadata: {
        workspaceId: ws.id,
        planCode: plan.code,
        billingPeriod: parsed.data.billingPeriod,
      },
    },
    success_url: `${appUrl}/billing?success=1`,
    cancel_url: `${appUrl}/billing?canceled=1`,
  });

  if (!session.url) {
    return { ok: false, error: 'Could not create Stripe Checkout session' };
  }

  return { ok: true, data: { url: session.url } };
}

export async function createAddonCheckoutAction(
  input: z.infer<typeof addonCheckoutSchema>
): Promise<ActionResult<{ url: string }>> {
  const ctx = await forWorkspace('owner');
  const parsed = addonCheckoutSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid add-on selection' };
  }

  if (!isStripeConfigured()) {
    return {
      ok: false,
      error:
        'Stripe is not configured yet (set STRIPE_SECRET_KEY in .env.local). You can grant add-ons locally via the Admin Panel.',
    };
  }

  const addon = ADDON_CATALOG.find((a) => a.kind === parsed.data.kind);
  if (!addon) return { ok: false, error: 'Unknown add-on' };

  const db = getDb();
  const [ws] = await db
    .select()
    .from(workspaces)
    .where(eq(workspaces.id, ctx.workspaceId))
    .limit(1);
  if (!ws) return { ok: false, error: 'Workspace not found' };

  const stripe = getStripeClient();
  const appUrl = process.env.APP_URL || 'http://localhost:3000';

  let customerId = ws.stripeCustomerId;
  if (!customerId) {
    const customer = await stripe.customers.create({
      email: ctx.user.email,
      name: ws.name,
      metadata: { workspaceId: ws.id },
    });
    customerId = customer.id;
    await db
      .update(workspaces)
      .set({ stripeCustomerId: customerId })
      .where(eq(workspaces.id, ws.id));
  }

  const envPriceId = process.env[addon.envPriceKey];
  const session = await stripe.checkout.sessions.create({
    mode: 'subscription',
    customer: customerId,
    line_items: [
      envPriceId
        ? { price: envPriceId, quantity: parsed.data.quantity }
        : {
            price_data: {
              currency: 'usd',
              unit_amount: addon.priceMonthCents,
              recurring: { interval: 'month' },
              product_data: {
                name: `Castwave Add-on: ${addon.name}`,
                description: addon.description,
              },
            },
            quantity: parsed.data.quantity,
          },
    ],
    metadata: {
      workspaceId: ws.id,
      addonKind: addon.kind,
      addonQty: String(parsed.data.quantity),
    },
    success_url: `${appUrl}/billing?success=1`,
    cancel_url: `${appUrl}/billing?canceled=1`,
  });

  if (!session.url) {
    return { ok: false, error: 'Could not create Stripe Checkout session' };
  }

  return { ok: true, data: { url: session.url } };
}

export async function openBillingPortalAction(): Promise<ActionResult<{ url: string }>> {
  const ctx = await forWorkspace('owner');

  if (!isStripeConfigured()) {
    return {
      ok: false,
      error: 'Stripe Customer Portal requires STRIPE_SECRET_KEY in .env.local.',
    };
  }

  const db = getDb();
  const [ws] = await db
    .select({ stripeCustomerId: workspaces.stripeCustomerId })
    .from(workspaces)
    .where(eq(workspaces.id, ctx.workspaceId))
    .limit(1);

  if (!ws?.stripeCustomerId) {
    return { ok: false, error: 'No active Stripe billing profile yet. Choose a paid plan first.' };
  }

  const stripe = getStripeClient();
  const appUrl = process.env.APP_URL || 'http://localhost:3000';
  const session = await stripe.billingPortal.sessions.create({
    customer: ws.stripeCustomerId,
    return_url: `${appUrl}/billing`,
  });

  return { ok: true, data: { url: session.url } };
}
