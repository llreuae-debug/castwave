import { AppShell } from '@/components/app-shell';
import { forWorkspace } from '@/server/db';

export const dynamic = 'force-dynamic';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const ctx = await forWorkspace('cohost');

  return (
    <AppShell
      userEmail={ctx.user.email}
      userName={ctx.user.name}
      userAvatar={ctx.user.avatarUrl}
      planCode={ctx.plan.code}
      has24x7={ctx.plan.has24x7Addon}
    >
      {children}
    </AppShell>
  );
}
