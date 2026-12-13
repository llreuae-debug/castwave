import Link from 'next/link';
import { acceptInviteAction } from '@/server/actions/team';

export const dynamic = 'force-dynamic';

export default async function AcceptInvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const result = await acceptInviteAction(token);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8 text-center">
        <h1 className="text-xl font-bold">
          {result.ok ? 'Invitation Accepted' : 'Workspace Invitation'}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {result.ok
            ? 'You have joined the workspace!'
            : result.error || 'Could not accept invitation.'}
        </p>
        <div className="mt-6">
          <Link
            href={result.ok ? '/' : '/auth'}
            className="inline-flex rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
          >
            {result.ok ? 'Go to Dashboard' : 'Sign in to Accept'}
          </Link>
        </div>
      </div>
    </div>
  );
}
