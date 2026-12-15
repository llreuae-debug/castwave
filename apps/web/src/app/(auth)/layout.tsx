import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getOptionalUser } from '@/server/auth';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Sign In or Create Account',
  description:
    'Sign in to your Castwave workspace or create a free account to multistream live and pre-recorded broadcasts.',
  alternates: { canonical: '/auth' },
  openGraph: {
    title: 'Sign In or Create Account | Castwave',
    description:
      'Access your Castwave multistreaming workspace or start free with 2 destinations.',
    url: '/auth',
  },
};

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  try {
    const user = await getOptionalUser();
    if (user) {
      redirect('/');
    }
  } catch {
    // Allow /auth to render cleanly even if DB check is transiently unavailable
  }
  return <>{children}</>;
}
