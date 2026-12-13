import { getAdminDashboardAction } from '@/server/actions/admin';
import { AdminPanelClient } from '@/components/admin-panel-client';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  const data = await getAdminDashboardAction();
  return <AdminPanelClient initialData={data} />;
}
