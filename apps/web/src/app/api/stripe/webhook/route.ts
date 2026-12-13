import { NextRequest, NextResponse } from 'next/server';
import {
  getStripeClient,
  processStripeWebhookEvent,
  type MinimalStripeEvent,
} from '@/server/billing';

export async function POST(req: NextRequest) {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  const sig = req.headers.get('stripe-signature');

  if (!webhookSecret || !sig) {
    return NextResponse.json({ error: 'Missing Stripe webhook signature or secret' }, { status: 400 });
  }

  const rawBody = await req.text();
  let event: MinimalStripeEvent;

  try {
    const stripe = getStripeClient();
    event = stripe.webhooks.constructEvent(
      rawBody,
      sig,
      webhookSecret
    ) as unknown as MinimalStripeEvent;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Invalid Stripe signature' },
      { status: 400 }
    );
  }

  const result = await processStripeWebhookEvent(event);
  return NextResponse.json({ received: true, ...result }, { status: 200 });
}
