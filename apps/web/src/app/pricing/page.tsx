import type { Metadata } from 'next';
import Link from 'next/link';
import { Check, Sparkles } from 'lucide-react';
import { CastwaveLogo } from '@/components/castwave-logo';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { JsonLd } from '@/components/json-ld';

export const metadata: Metadata = {
  title: 'Pricing & Plans',
  description:
    'Compare Castwave Free, Basic, Standard, Professional, and Enterprise multistreaming plans, destination limits, storage, and add-ons.',
  alternates: { canonical: '/pricing' },
  openGraph: {
    title: 'Pricing & Plans | Castwave',
    description:
      'Transparent multistreaming pricing starting at $0/month. Scale destinations, 1080p quality, seats, and storage anytime.',
    url: '/pricing',
  },
};

const PUBLIC_PLANS = [
  {
    code: 'free',
    name: 'Free',
    price: '$0',
    features: ['2 destinations', '720p HD', '1 GB storage', '15 min pre-recorded', '1 hr live / RTMP'],
  },
  {
    code: 'basic',
    name: 'Basic',
    price: '$15',
    features: ['5 destinations', '720p HD', '5 GB storage', '1 hr pre-recorded', 'No watermark', 'Stream Players'],
  },
  {
    code: 'standard',
    name: 'Standard',
    price: '$39',
    recommended: true,
    features: ['10 destinations', '1080p Full HD', '20 GB storage', '3 hr pre-recorded', '4 team seats', 'Recurring streams'],
  },
  {
    code: 'professional',
    name: 'Professional',
    price: '$49',
    features: ['30 destinations', '1080p Full HD', '50 GB storage', '8 hr pre-recorded', '6 seats', 'Teleprompter & Live Sales'],
  },
  {
    code: 'enterprise',
    name: 'Enterprise',
    price: '$99',
    features: ['50 destinations', '1080p Full HD', '150 GB storage', '20 hr streams', '10 seats', 'Backup key & 24/7'],
  },
];

export default function PublicPricingPage() {
  const offerSchema = {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: 'Castwave Multistreaming',
    provider: { '@type': 'Organization', name: 'Castwave' },
    hasOfferCatalog: {
      '@type': 'OfferCatalog',
      name: 'Castwave Plans',
      itemListElement: PUBLIC_PLANS.map((p) => ({
        '@type': 'Offer',
        name: `${p.name} Plan`,
        price: p.price.replace('$', ''),
        priceCurrency: 'USD',
      })),
    },
  };

  return (
    <div className="min-h-screen px-6 py-8">
      <JsonLd data={offerSchema} />
      <header className="mx-auto flex max-w-6xl items-center justify-between pb-10">
        <Link href="/landing">
          <CastwaveLogo size={32} />
        </Link>
        <div className="flex items-center gap-3">
          <Link href="/auth" className="emerald-pill px-4 py-2 text-xs font-medium">
            Sign in
          </Link>
          <Link href="/auth" className="metal copper-pill px-5 py-2 text-xs">
            Start Free
          </Link>
        </div>
      </header>

      <main id="main-content" className="mx-auto max-w-6xl space-y-10">
        <Breadcrumbs
          items={[
            { label: 'Home', href: '/landing' },
            { label: 'Pricing', href: '/pricing' },
          ]}
        />
        <div className="text-center">
          <h1 className="heading-display text-3xl sm:text-5xl">Simple, Transparent Pricing</h1>
          <p className="mx-auto mt-3 max-w-xl text-sm text-muted-foreground">
            Start free and scale destinations, storage, bandwidth, and team seats as your audience grows.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-5">
          {PUBLIC_PLANS.map((p) => (
            <div
              key={p.code}
              className={`flex flex-col justify-between p-6 ${
                p.recommended ? 'metal metal-card' : 'green-tile'
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <h2
                    className={`text-base font-semibold ${
                      p.recommended ? 'text-ink' : 'text-cream'
                    }`}
                  >
                    {p.name}
                  </h2>
                  {p.recommended && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-bg-deep px-2.5 py-0.5 text-[10px] font-semibold text-copper-300">
                      <Sparkles className="h-3 w-3" />
                      Recommended
                    </span>
                  )}
                </div>

                <div className="mt-4 flex items-baseline gap-1">
                  <span
                    className={`font-mono text-3xl font-semibold ${
                      p.recommended ? 'text-ink' : 'text-copper-100'
                    }`}
                  >
                    {p.price}
                  </span>
                  <span className={`text-xs ${p.recommended ? 'text-ink-muted' : 'text-muted-foreground'}`}>
                    /mo
                  </span>
                </div>

                <ul className="mt-5 space-y-2.5 text-xs">
                  {p.features.map((f) => (
                    <li
                      key={f}
                      className={`flex items-center gap-2 ${
                        p.recommended ? 'text-ink' : 'text-foreground/85'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                href="/auth"
                className={`mt-6 block w-full py-2.5 text-center text-xs font-semibold ${
                  p.recommended ? 'emerald-pill' : 'metal copper-pill'
                }`}
              >
                {p.code === 'free' ? 'Start Free' : `Choose ${p.name}`}
              </Link>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
