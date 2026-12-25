import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { findGuide, GUIDES_UPDATED, HELP_GUIDES } from '@/config/help-guides';
import { ORGANIZATION_ID, pageMetadata, SITE_URL } from '@/lib/seo';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { JsonLd } from '@/components/json-ld';
import { PublicFooter, PublicHeader } from '@/components/public-layout';

interface GuidePageProps {
  params: Promise<{ slug: string }>;
}

export const dynamicParams = false;

export function generateStaticParams() {
  return HELP_GUIDES.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: GuidePageProps): Promise<Metadata> {
  const guide = findGuide((await params).slug);
  if (!guide) return {};
  return pageMetadata({
    title: guide.title,
    description: guide.description,
    path: `/help/${guide.slug}`,
    type: 'article',
  });
}

export default async function GuidePage({ params }: GuidePageProps) {
  const guide = findGuide((await params).slug);
  if (!guide) notFound();
  const path = `/help/${guide.slug}`;

  return (
    <div className="min-h-screen px-6 py-8">
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'TechArticle',
          headline: guide.title,
          description: guide.description,
          mainEntityOfPage: `${SITE_URL}${path}`,
          dateModified: GUIDES_UPDATED,
          author: { '@id': ORGANIZATION_ID },
          publisher: { '@id': ORGANIZATION_ID },
        }}
      />
      <PublicHeader />
      <main id="main-content" className="mx-auto max-w-3xl space-y-8">
        <Breadcrumbs
          items={[
            { label: 'Home', href: '/landing' },
            { label: 'Help Center', href: '/help' },
            { label: guide.title, href: path },
          ]}
        />
        <h1 className="heading-display text-3xl">{guide.title}</h1>
        <p className="text-base leading-relaxed">{guide.answer}</p>
        <section className="space-y-4">
          <h2 className="text-xl font-semibold">Steps</h2>
          <ol className="space-y-3">
            {guide.steps.map((step, index) => (
              <li key={step.name} className="green-tile p-5">
                <h3 className="text-base font-medium">{index + 1}. {step.name}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{step.text}</p>
              </li>
            ))}
          </ol>
        </section>
        <section className="space-y-4">
          <h2 className="text-xl font-semibold">Common questions</h2>
          {guide.faqs.map((faq) => (
            <div key={faq.q}>
              <h3 className="text-base font-medium">{faq.q}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{faq.a}</p>
            </div>
          ))}
        </section>
        <p className="text-sm">
          <Link href="/" className="underline">Open your workspace</Link> or{' '}
          <Link href="/pricing" className="underline">compare plan limits</Link>.
        </p>
        <p className="text-xs text-muted-foreground">
          Last updated <time dateTime={GUIDES_UPDATED}>{GUIDES_UPDATED}</time>
        </p>
      </main>
      <PublicFooter />
    </div>
  );
}
