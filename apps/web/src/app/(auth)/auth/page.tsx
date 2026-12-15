import { redirect } from 'next/navigation';
import { getOptionalUser } from '@/server/auth';
import { AuthClient } from '@/components/auth-client';

export const dynamic = 'force-dynamic';

export default async function AuthPage() {
  let user = null;
  try {
    user = await getOptionalUser();
  } catch (err) {
    console.error('[AuthPage getOptionalUser]', err);
  }
  if (user) {
    redirect('/');
  }
  return <AuthClient />;
}
