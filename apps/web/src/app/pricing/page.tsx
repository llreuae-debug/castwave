import Link from 'next/link';
import { Check, Sparkles } from 'lucide-react';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { JsonLd } from '@/components/json-ld';
import { PublicFooter, PublicHeader } from '@/components/public-layout';
import { formatGb, formatMinutes, PUBLIC_PLANS, type PublicPlan } from '@/config/public-plans';
import { ORGANIZATION_ID, pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'Multistreaming Pricing and Plans',
  description:
    'Compare Cast Wave Live plans from $0 to $99 a month: destinations, video quality, storage, stream length, studio guests and team seats side by side.',
  path: '/pricing',
});

const PRICING_FAQS = [
  {
    q: 'Is Cast Wave Live free to use?',
    a: 'Yes. The Free plan costs $0 and includes 2 destinations per stream, 720p output, 1 GB of storage, pre-recorded streams up to 15 minutes, and live sessions up to 1 hour.',
  },
  {
    q: 'Which plan do I need for 1080p streaming?',
    a: 'Standard, at $39 per month or $374 per year, is the lowest plan with 1080p output. Free and Basic stream at up to 720p.',
  },
  {
    q: 'How much does yearly billing save?',
    a: 'Yearly billing costs about 20% less than paying monthly. Basic, for example, is $144 per year instead of $180.',
  },
];

const COMPARISON_ROWS: Array<{ label: string; value: (plan: PublicPlan) => string }> = [
  { label: 'Monthly price', value: (p) => `$${p.monthUsd}` },
  { label: 'Yearly price', value: (p) => `$${p.yearUsd}` },
  { label: 'Destinations per stream', value: (p) => String(p.destinations) },
  { label: 'Maximum quality', value: (p) => `${p.maxHeight}p` },
  { label: 'Pre-recorded stream length', value: (p) => formatMinutes(p.prerecordedMinutes) },
  { label: 'Live session length', value: (p) => formatMinutes(p.liveMinutes) },
  { label: 'Storage', value: (p) => formatGb(p.storageGb) },
  { label: 'Monthly bandwidth', value: (p) => formatGb(p.bandwidthGb) },
  { label: 'Stream keys', value: (p) => String(p.streamKeys) },
  { label: 'Studio guests', value: (p) => String(p.guests) },
  { label: 'Team seats', value: (p) => String(p.seats) },
  { label: 'Encoder protocols', value: (p) => p.ingest },
];

const PLAN_CARDS = [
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
    name: 'Cast Wave Live Multistreaming',
    provider: { '@id': ORGANIZATION_ID },
    hasOfferCatalog: {
      '@type': 'OfferCatalog',
      name: 'Cast Wave Live Plans',
      itemListElement: PLAN_CARDS.map((p) => ({
        '@type': 'Offer',
        name: `${p.name} Plan`,
        price: p.price.replace('$', ''),
        priceCurrency: 'USD',
      })),
    },
  };

  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: PRICING_FAQS.map((faq) => ({
      '@type': 'Question',
      name: faq.q,
      acceptedAnswer: { '@type': 'Answer', text: faq.a },
    })),
  };

  return (
    <div className="min-h-screen px-6 py-8">
      <JsonLd data={offerSchema} />
      <JsonLd data={faqSchema} />
      <PublicHeader />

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
          {PLAN_CARDS.map((p) => (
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
                href="/"
                className={`mt-6 block w-full py-2.5 text-center text-xs font-semibold ${
                  p.recommended ? 'emerald-pill' : 'metal copper-pill'
                }`}
              >
                {p.code === 'free' ? 'Start Free' : `Choose ${p.name}`}
              </Link>
            </div>
          ))}
        </div>

        <section className="space-y-4">
          <h2 className="heading-display text-2xl">Compare plan limits</h2>
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Plan comparison">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead>
                <tr className="border-b border-border">
                  <th scope="col" className="p-3">Limit</th>
                  {PUBLIC_PLANS.map((plan) => (
                    <th key={plan.code} scope="col" className="p-3">{plan.name}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {COMPARISON_ROWS.map((row) => (
                  <tr key={row.label} className="border-b border-border">
                    <th scope="row" className="p-3 font-medium">{row.label}</th>
                    {PUBLIC_PLANS.map((plan) => (
                      <td key={plan.code} className="p-3 text-muted-foreground">{row.value(plan)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="max-w-3xl space-y-4">
          <h2 className="heading-display text-2xl">Pricing questions</h2>
          {PRICING_FAQS.map((faq) => (
            <div key={faq.q}>
              <h3 className="text-base font-medium">{faq.q}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{faq.a}</p>
            </div>
          ))}
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}
