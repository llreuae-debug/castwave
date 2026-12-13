'use client';

import { Sparkles, X } from 'lucide-react';
import Link from 'next/link';

export interface UpgradeModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  message: string;
  requiredPlan?: string;
}

const PLAN_LABELS: Record<string, string> = {
  free: 'Free',
  basic: 'Basic',
  standard: 'Standard',
  professional: 'Professional',
  enterprise: 'Enterprise',
};

export function UpgradeModal({
  open,
  onClose,
  title = 'Upgrade your plan',
  message,
  requiredPlan = 'basic',
}: UpgradeModalProps) {
  if (!open) return null;

  const planLabel = PLAN_LABELS[requiredPlan.toLowerCase()] ?? requiredPlan;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upgrade-modal-title"
    >
      <div className="cream-card w-full max-w-md p-7 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="metal flex h-10 w-10 items-center justify-center rounded-full text-ink">
              <Sparkles className="h-5 w-5" strokeWidth={1.5} />
            </div>
            <div>
              <h2
                id="upgrade-modal-title"
                className="font-display text-lg font-normal uppercase tracking-[0.08em] text-ink"
              >
                {title}
              </h2>
              <p className="text-xs font-semibold text-copper-700">
                Requires {planLabel} plan or higher
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-ink-muted hover:bg-ink/10"
            aria-label="Close upgrade dialog"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        <p className="mt-4 text-sm text-ink-muted">{message}</p>

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-ink/20 px-4 py-2 text-xs font-semibold text-ink hover:bg-ink/5"
          >
            Not now
          </button>
          <Link
            href="/billing"
            onClick={onClose}
            className="metal copper-pill px-5 py-2 text-xs"
          >
            Upgrade to {planLabel}
          </Link>
        </div>
      </div>
    </div>
  );
}
