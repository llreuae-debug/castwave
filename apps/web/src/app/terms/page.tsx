import type { Metadata } from 'next';
import Link from 'next/link';
import { APP_NAME } from '@/config/brand';
import { CastwaveLogo } from '@/components/castwave-logo';
import { Breadcrumbs } from '@/components/breadcrumbs';

export const metadata: Metadata = {
  title: 'Terms of Service',
  description: `Terms of Service for using the ${APP_NAME} multistreaming platform.`,
  alternates: { canonical: '/terms' },
};

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-6 py-12">
      <Link href="/landing">
        <CastwaveLogo size={32} />
      </Link>
      <Breadcrumbs
        items={[
          { label: 'Home', href: '/landing' },
          { label: 'Terms of Service', href: '/terms' },
        ]}
      />
      <main id="main-content" className="space-y-6">
        <h1 className="heading-display text-3xl">Terms of Service</h1>
        <article className="green-tile space-y-4 p-8 text-sm leading-relaxed text-foreground/85">
          <p>
            Welcome to {APP_NAME}. By creating a workspace or broadcasting through our platform, you
            agree to comply with all applicable copyright laws and the terms of every third-party
            streaming destination you connect.
          </p>
          <p>
            Subscriptions renew automatically until cancelled from your Billing portal. Workspace
            bandwidth and storage limits correspond to your active plan and add-ons.
          </p>
        </article>
      </main>
    </div>
  );
}
