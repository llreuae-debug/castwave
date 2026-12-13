import { getBillingStateAction } from '@/server/actions/billing';
import { BillingClient } from '@/components/billing-client';

export const dynamic = 'force-dynamic';

export default async function BillingPage() {
  const state = await getBillingStateAction();
  return <BillingClient initial={state} />;
}
