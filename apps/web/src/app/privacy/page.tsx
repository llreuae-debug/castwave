import type { Metadata } from 'next';
import Link from 'next/link';
import { APP_NAME } from '@/config/brand';
import { CastwaveLogo } from '@/components/castwave-logo';
import { Breadcrumbs } from '@/components/breadcrumbs';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: `Privacy Policy describing how ${APP_NAME} secures accounts, uploads, and encrypted destination keys.`,
  alternates: { canonical: '/privacy' },
};

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-6 py-12">
      <Link href="/landing">
        <CastwaveLogo size={32} />
      </Link>
      <Breadcrumbs
        items={[
          { label: 'Home', href: '/landing' },
          { label: 'Privacy Policy', href: '/privacy' },
        ]}
      />
      <main id="main-content" className="space-y-6">
        <h1 className="heading-display text-3xl">Privacy Policy</h1>
        <article className="green-tile space-y-4 p-8 text-sm leading-relaxed text-foreground/85">
          <p>
            {APP_NAME} stores only the account details, media uploads, and encrypted destination
            credentials needed to deliver your multistream broadcasts.
          </p>
          <p>
            All platform OAuth tokens and RTMP stream keys are encrypted at rest with AES-256-GCM and
            are never returned to the browser after saving.
          </p>
        </article>
      </main>
    </div>
  );
}
