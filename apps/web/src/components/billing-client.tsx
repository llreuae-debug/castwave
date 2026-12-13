'use client';

import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Check, CreditCard, ExternalLink, Loader2, PackagePlus, Sparkles } from 'lucide-react';
import {
  createAddonCheckoutAction,
  createCheckoutAction,
  openBillingPortalAction,
  type BillingStateDTO,
} from '@/server/actions/billing';
import { StatusBadge } from './status-badge';
import { GlassTabs } from './ui/glass-tabs';

function formatBytes(bytes: number): string {
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(0)} MB`;
  if (bytes < 1024 ** 4) return `${(bytes / 1024 ** 3).toFixed(1)} GB`;
  return `${(bytes / 1024 ** 4).toFixed(1)} TB`;
}

function formatDuration(sec: number): string {
  if (sec < 3600) return `${Math.round(sec / 60)} min`;
  const h = sec / 3600;
  return h === 1 ? '1 hr' : `${h} hrs`;
}

export function BillingClient({ initial }: { initial: BillingStateDTO }) {
  const searchParams = useSearchParams();
  const successParam = searchParams.get('success');
  const canceledParam = searchParams.get('canceled');

  const [period, setPeriod] = useState<'month' | 'year'>('month');
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { workspace, plans, addons } = initial;

  const storagePct = Math.min(
    100,
    Math.round((workspace.storageUsedBytes / Math.max(1, workspace.storageLimitBytes)) * 100)
  );
  const bandwidthPct = Math.min(
    100,
    Math.round((workspace.egressBytes / Math.max(1, workspace.bandwidthLimitBytes)) * 100)
  );

  const handlePlanSelect = async (planCode: 'basic' | 'standard' | 'professional' | 'enterprise') => {
    setError(null);
    setBusyKey(`plan-${planCode}`);
    try {
      const res = await createCheckoutAction({ planCode, billingPeriod: period });
      if (!res.ok || !res.data?.url) {
        setError(res.error ?? 'Could not start checkout');
        return;
      }
      window.location.href = res.data.url;
    } finally {
      setBusyKey(null);
    }
  };

  const handlePortal = async () => {
    setError(null);
    setBusyKey('portal');
    try {
      const res = await openBillingPortalAction();
      if (!res.ok || !res.data?.url) {
        setError(res.error ?? 'Could not open Stripe billing portal');
        return;
      }
      window.location.href = res.data.url;
    } finally {
      setBusyKey(null);
    }
  };

  const handleAddon = async (
    kind: 'destinations_5' | 'seats_2' | 'storage_10gb' | 'bandwidth_1tb' | 'stream_24x7'
  ) => {
    setError(null);
    setBusyKey(`addon-${kind}`);
    try {
      const res = await createAddonCheckoutAction({ kind, quantity: 1 });
      if (!res.ok || !res.data?.url) {
        setError(res.error ?? 'Could not start add-on checkout');
        return;
      }
      window.location.href = res.data.url;
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Billing &amp; Plans</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage your subscription, add-ons, and monthly bandwidth usage.
          </p>
        </div>

        <button
          type="button"
          disabled={busyKey !== null}
          onClick={handlePortal}
          className="inline-flex items-center gap-2 self-start rounded-lg border border-border bg-card px-4 py-2 text-sm font-medium hover:bg-muted disabled:opacity-60 sm:self-auto"
        >
          {busyKey === 'portal' ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <CreditCard className="h-4 w-4" />
          )}
          <span>Manage Billing</span>
          <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" />
        </button>
      </div>

      {successParam && (
        <div
          role="status"
          className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300"
        >
          Subscription updated! Your new plan limits are active.
        </div>
      )}

      {canceledParam && (
        <div className="rounded-xl border border-border bg-muted/50 px-4 py-3 text-sm text-muted-foreground">
          Checkout was cancelled. No charges were made.
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </div>
      )}

      {/* Current Plan & Usage Summary */}
      <section className="grid gap-4 rounded-2xl border border-border bg-card p-6 lg:grid-cols-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Current Plan
          </p>
          <div className="mt-2 flex items-center gap-2.5">
            <span className="text-2xl font-bold capitalize">{workspace.planCode}</span>
            <StatusBadge
              status={
                workspace.subscriptionStatus === 'active'
                  ? 'connected'
                  : workspace.subscriptionStatus === 'past_due'
                    ? 'failed'
                    : 'draft'
              }
            />
          </div>
          {workspace.currentPeriodEnd && (
            <p className="mt-1 text-xs text-muted-foreground">
              {workspace.cancelAtPeriodEnd ? 'Cancels' : 'Renews'} on{' '}
              {new Date(workspace.currentPeriodEnd).toLocaleDateString()}
            </p>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between text-xs font-medium">
            <span>Monthly Bandwidth</span>
            <span>
              {formatBytes(workspace.egressBytes)} / {formatBytes(workspace.bandwidthLimitBytes)}
            </span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
            <div
              className={`h-full transition-all ${
                bandwidthPct >= 80 ? 'bg-amber-500' : 'bg-primary'
              }`}
              style={{ width: `${bandwidthPct}%` }}
            />
          </div>
          <p className="mt-1 text-xs text-muted-foreground">{bandwidthPct}% of monthly cap used</p>
        </div>

        <div>
          <div className="flex items-center justify-between text-xs font-medium">
            <span>Library Storage</span>
            <span>
              {formatBytes(workspace.storageUsedBytes)} / {formatBytes(workspace.storageLimitBytes)}
            </span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
            <div className="h-full bg-primary transition-all" style={{ width: `${storagePct}%` }} />
          </div>
          <p className="mt-1 text-xs text-muted-foreground">{storagePct}% of storage used</p>
        </div>
      </section>

      {/* Monthly / Yearly Liquid Glass Tabs */}
      <div className="flex items-center justify-center">
        <GlassTabs
          value={period}
          onChange={setPeriod}
          options={[
            { id: 'month', label: 'Monthly' },
            { id: 'year', label: 'Yearly', badge: 'Save 20%' },
          ]}
        />
      </div>

      {/* 5 Plan Cards */}
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        {plans.map((plan) => {
          const isCurrent = workspace.planCode === plan.code;
          const isRecommended = plan.code === 'standard';
          const priceDisplay =
            period === 'year'
              ? Math.round(plan.priceYearCents / 12 / 100)
              : Math.round(plan.priceMonthCents / 100);

          return (
            <div
              key={plan.code}
              data-testid={`plan-card-${plan.code}`}
              className={`flex flex-col justify-between p-5 ${
                isRecommended ? 'metal metal-card' : 'green-tile'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2 className={`text-base font-bold ${isRecommended ? 'text-ink' : ''}`}>
                    {plan.name}
                  </h2>
                  {isRecommended && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-bg-deep px-2.5 py-0.5 text-[10px] font-semibold text-copper-300">
                      <Sparkles className="h-3 w-3" />
                      Recommended
                    </span>
                  )}
                </div>

                <div className="mt-3 flex items-baseline gap-1">
                  <span
                    className={`font-mono text-3xl font-bold ${
                      isRecommended ? 'text-ink' : 'text-copper-100'
                    }`}
                  >
                    ${priceDisplay}
                  </span>
                  <span
                    className={`text-xs ${
                      isRecommended ? 'text-ink-muted' : 'text-muted-foreground'
                    }`}
                  >
                    /mo
                  </span>
                </div>
                {period === 'year' && plan.priceYearCents > 0 && (
                  <p
                    className={`text-[11px] ${
                      isRecommended ? 'text-ink-muted' : 'text-muted-foreground'
                    }`}
                  >
                    Billed ${(plan.priceYearCents / 100).toFixed(0)}/year
                  </p>
                )}

                <ul
                  className={`mt-4 space-y-2 text-xs ${
                    isRecommended ? 'text-ink' : 'text-muted-foreground'
                  }`}
                >
                  <li className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 shrink-0 text-primary" />
                    <span>{plan.maxDestinations} destinations</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 shrink-0 text-primary" />
                    <span>Up to {plan.maxHeight}p quality</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 shrink-0 text-primary" />
                    <span>{formatBytes(plan.storageBytes)} storage</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 shrink-0 text-primary" />
                    <span>{formatBytes(plan.bandwidthBytesMonth)}/mo egress</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 shrink-0 text-primary" />
                    <span>Pre-recorded: {formatDuration(plan.prerecordedMaxSeconds)}</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 shrink-0 text-primary" />
                    <span>Live session: {formatDuration(plan.liveSessionMaxSeconds)}</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 shrink-0 text-primary" />
                    <span>
                      {plan.streamKeys} key{plan.streamKeys === 1 ? '' : 's'} · {plan.seats} seat
                      {plan.seats === 1 ? '' : 's'}
                    </span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 shrink-0 text-primary" />
                    <span>
                      {plan.features.includes('remove_watermark')
                        ? 'No watermark'
                        : 'Castwave watermark'}
                    </span>
                  </li>
                </ul>
              </div>

              <div className="mt-6">
                {isCurrent ? (
                  <span className="block w-full rounded-lg border border-border bg-muted/60 py-2 text-center text-xs font-semibold">
                    Current Plan
                  </span>
                ) : plan.code === 'free' ? (
                  <button
                    type="button"
                    onClick={handlePortal}
                    className="w-full rounded-lg border border-border py-2 text-xs font-medium hover:bg-muted"
                  >
                    Manage in Portal
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busyKey !== null}
                    onClick={() =>
                      handlePlanSelect(
                        plan.code as 'basic' | 'standard' | 'professional' | 'enterprise'
                      )
                    }
                    className={`inline-flex w-full items-center justify-center gap-1.5 py-2 text-xs font-semibold transition ${
                      isRecommended ? 'emerald-pill' : 'metal copper-pill'
                    }`}
                  >
                    {busyKey === `plan-${plan.code}` && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    )}
                    <span>Upgrade to {plan.name}</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </section>

      {/* 5 Add-ons */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <PackagePlus className="h-5 w-5 text-primary" />
          <h2 className="text-lg font-semibold">Power-up Add-ons</h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {addons.map((addon) => (
            <div
              key={addon.kind}
              className="flex flex-col justify-between rounded-2xl border border-border bg-card p-5"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-semibold">{addon.name}</h3>
                  <span className="text-sm font-bold">
                    ${(addon.priceMonthCents / 100).toFixed(0)}/mo
                  </span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">{addon.description}</p>
              </div>
              <div className="mt-4 flex items-center justify-between">
                <span className="text-xs text-muted-foreground">
                  Active: <strong>{addon.currentQuantity}</strong>
                </span>
                <button
                  type="button"
                  disabled={busyKey !== null}
                  onClick={() => handleAddon(addon.kind)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted"
                >
                  {busyKey === `addon-${addon.kind}` && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  <span>Add</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
