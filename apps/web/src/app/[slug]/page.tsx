import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { loadPublicWatchPage } from '@/server/actions/watch-pages';
import { PublicWatchPageClient } from '@/components/public-watch-page-client';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const data = await loadPublicWatchPage(slug);
  if (!data) return { title: 'Not Found' };
  return {
    title: data.page.title,
    description:
      data.page.branding.tagline ||
      `Watch ${data.page.title} live and on demand on Castwave.`,
  };
}

export default async function PublicWatchPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const data = await loadPublicWatchPage(slug);
  if (!data) notFound();
  return <PublicWatchPageClient data={data} />;
}
