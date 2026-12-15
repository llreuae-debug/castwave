import type { Metadata } from 'next';
import { getWorkspaceAnalyticsAction } from '@/server/actions/analytics';
import { AnalyticsClient } from '@/components/analytics-client';

export const metadata: Metadata = {
  title: 'Analytics & Reporting',
};

export default async function AnalyticsPage() {
  const initial = await getWorkspaceAnalyticsAction({ rangeDays: 30, platform: 'all' });
  return <AnalyticsClient initial={initial} />;
}
