'use client';

import { useState } from 'react';
import {
  Activity,
  Ban,
  Building2,
  CheckCircle2,
  Film,
  HardDrive,
  Loader2,
  Megaphone,
  PackagePlus,
  Radio,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Shield,
  Sliders,
  Square,
  Trash2,
  Tv,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import {
  adminBroadcastNotificationAction,
  adminCancelStreamAction,
  adminDeleteMediaAction,
  adminDeleteStreamAction,
  adminDeleteWorkspaceAction,
  adminDisconnectDestinationAction,
  adminForceStopStreamAction,
  adminResetWorkspaceUsageAction,
  adminSetWorkspaceAddonAction,
  adminToggleUserSuspendedAction,
  adminUpdatePlanAction,
  adminUpdateWorkspacePlanAction,
  getAdminDashboardAction,
  type AdminDashboardData,
} from '@/server/actions/admin';
import { StatusBadge } from './status-badge';
import { GlassTabs } from './ui/glass-tabs';

type TabId = 'overview' | 'workspaces' | 'users' | 'streams' | 'plans' | 'moderation';

const ADDON_KINDS = [
  { kind: 'destinations_5', label: '+5 Destinations' },
  { kind: 'seats_2', label: '+2 Team Seats' },
  { kind: 'storage_10gb', label: '+10 GB Storage' },
  { kind: 'bandwidth_1tb', label: '+1 TB Bandwidth' },
  { kind: 'stream_24x7', label: '24/7 Streaming' },
] as const;

const PLAN_CODES = ['free', 'basic', 'standard', 'professional', 'enterprise'] as const;
const SUB_STATUSES = ['none', 'active', 'trialing', 'past_due', 'paused', 'canceled'] as const;
const INGEST_PROTOCOLS = ['rtmp', 'rtmps', 'srt', 'whip'] as const;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
  if (bytes < 1024 ** 4) return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
  return `${(bytes / 1024 ** 4).toFixed(2)} TB`;
}

export function AdminPanelClient({ initialData }: { initialData: AdminDashboardData }) {
  const [data, setData] = useState<AdminDashboardData>(initialData);
  const [tab, setTab] = useState<TabId>('overview');
  const [query, setQuery] = useState('');
  const [streamFilter, setStreamFilter] = useState<'all' | 'active' | 'scheduled' | 'past'>('all');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Addon modal
  const [addonWsId, setAddonWsId] = useState<string | null>(null);

  // Broadcast form
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastMessage, setBroadcastMessage] = useState('');
  const [broadcastWsId, setBroadcastWsId] = useState('');

  // Editable plans local state
  const [planDrafts, setPlanDrafts] = useState(initialData.plans);

  const notify = (kind: 'ok' | 'err', text: string) => {
    setToast({ kind, text });
    setTimeout(() => setToast(null), 4000);
  };

  const refresh = async () => {
    setBusy(true);
    try {
      const fresh = await getAdminDashboardAction();
      setData(fresh);
      setPlanDrafts(fresh.plans);
    } finally {
      setBusy(false);
    }
  };

  const runAction = async (fn: () => Promise<{ ok: boolean; error?: string }>, successMsg: string) => {
    setBusy(true);
    try {
      const res = await fn();
      if (!res.ok) {
        notify('err', res.error ?? 'Operation failed');
        return;
      }
      await refresh();
      notify('ok', successMsg);
    } finally {
      setBusy(false);
    }
  };

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await adminBroadcastNotificationAction({
        workspaceId: broadcastWsId || undefined,
        title: broadcastTitle,
        message: broadcastMessage,
      });
      if (!res.ok) {
        notify('err', res.error ?? 'Failed to send announcement');
        return;
      }
      setBroadcastTitle('');
      setBroadcastMessage('');
      notify('ok', `Announcement sent to ${res.data?.sentCount ?? 0} workspace(s).`);
    } finally {
      setBusy(false);
    }
  };

  const q = query.trim().toLowerCase();
  const filteredWorkspaces = data.workspaces.filter(
    (w) => !q || w.name.toLowerCase().includes(q) || w.ownerEmail.toLowerCase().includes(q)
  );
  const filteredUsers = data.users.filter(
    (u) =>
      !q ||
      u.email.toLowerCase().includes(q) ||
      (u.name ?? '').toLowerCase().includes(q)
  );
  const filteredStreams = data.streams.filter((s) => {
    if (streamFilter === 'active' && !['starting', 'live', 'ending'].includes(s.status)) return false;
    if (streamFilter === 'scheduled' && s.status !== 'scheduled') return false;
    if (streamFilter === 'past' && !['ended', 'failed', 'cancelled'].includes(s.status)) return false;
    if (q && !s.title.toLowerCase().includes(q) && !s.workspaceName.toLowerCase().includes(q)) {
      return false;
    }
    return true;
  });

  const addonWs = data.workspaces.find((w) => w.id === addonWsId) ?? null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Shield className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Admin Control Center</h1>
            <p className="text-sm text-muted-foreground">
              Full platform control over users, workspaces, plans, live relays, and moderation.
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={refresh}
          className="inline-flex items-center gap-1.5 self-start rounded-lg border border-border bg-card px-3.5 py-2 text-sm font-medium hover:bg-muted sm:self-auto"
        >
          <RefreshCw className={`h-4 w-4 ${busy ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {toast && (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 text-sm font-medium ${
            toast.kind === 'ok'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              : 'border-destructive/30 bg-destructive/10 text-destructive'
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* Navigation Liquid Glass Tabs */}
      <div className="overflow-x-auto pb-1">
        <GlassTabs
          value={tab}
          onChange={setTab}
          options={[
            { id: 'overview', label: 'Overview', icon: <Activity className="h-3.5 w-3.5" /> },
            {
              id: 'workspaces',
              label: `Workspaces (${data.workspaces.length})`,
              icon: <Building2 className="h-3.5 w-3.5" />,
            },
            {
              id: 'users',
              label: `Users (${data.users.length})`,
              icon: <Users className="h-3.5 w-3.5" />,
            },
            {
              id: 'streams',
              label: `Streams (${data.streams.length})`,
              icon: <Tv className="h-3.5 w-3.5" />,
            },
            { id: 'plans', label: 'Plans & Limits', icon: <Sliders className="h-3.5 w-3.5" /> },
            {
              id: 'moderation',
              label: 'Destinations & Media',
              icon: <Radio className="h-3.5 w-3.5" />,
            },
          ]}
        />
      </div>

      {/* TAB 1: OVERVIEW */}
      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-2xl border border-border bg-card p-5">
              <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                <span>TOTAL USERS</span>
                <Users className="h-4 w-4" />
              </div>
              <p className="mt-2 text-3xl font-bold">{data.metrics.totalUsers}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {data.metrics.suspendedUsers} suspended
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-card p-5">
              <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                <span>WORKSPACES</span>
                <Building2 className="h-4 w-4" />
              </div>
              <p className="mt-2 text-3xl font-bold">{data.metrics.totalWorkspaces}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {data.metrics.connectedDestinations} connected destinations
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-card p-5">
              <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                <span>LIVE / SCHEDULED STREAMS</span>
                <Tv className="h-4 w-4" />
              </div>
              <p className="mt-2 text-3xl font-bold">{data.metrics.liveStreams}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {data.metrics.scheduledStreams} upcoming scheduled
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-card p-5 sm:col-span-2 lg:col-span-3">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                    <HardDrive className="h-4 w-4" />
                    <span>PLATFORM STORAGE &amp; MONTHLY EGRESS</span>
                  </div>
                  <p className="mt-2 text-lg font-semibold">
                    Storage: {formatBytes(data.metrics.totalStorageBytes)} · Monthly Egress:{' '}
                    {formatBytes(data.metrics.monthlyEgressBytes)}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* System Broadcast Announcement */}
          <form
            onSubmit={handleBroadcast}
            className="space-y-4 rounded-2xl border border-border bg-card p-6"
          >
            <div className="flex items-center gap-2">
              <Megaphone className="h-5 w-5 text-primary" />
              <h2 className="text-lg font-semibold">Broadcast System Notification</h2>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="bc-target" className="block text-sm font-medium">
                  Target Workspace
                </label>
                <select
                  id="bc-target"
                  value={broadcastWsId}
                  onChange={(e) => setBroadcastWsId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                >
                  <option value="">All Workspaces ({data.workspaces.length})</option>
                  {data.workspaces.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name} ({w.ownerEmail})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="bc-title" className="block text-sm font-medium">
                  Title
                </label>
                <input
                  id="bc-title"
                  type="text"
                  required
                  value={broadcastTitle}
                  onChange={(e) => setBroadcastTitle(e.target.value)}
                  placeholder="Scheduled maintenance window"
                  className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label htmlFor="bc-msg" className="block text-sm font-medium">
                Message
              </label>
              <textarea
                id="bc-msg"
                rows={2}
                required
                value={broadcastMessage}
                onChange={(e) => setBroadcastMessage(e.target.value)}
                placeholder="Write a platform announcement..."
                className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-60"
            >
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Send Announcement</span>
            </button>
          </form>
        </div>
      )}

      {/* Search bar for Workspaces / Users / Streams */}
      {['workspaces', 'users', 'streams'].includes(tab) && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${tab}...`}
              className="w-full rounded-lg border border-border bg-card py-2 pl-9 pr-3 text-sm"
            />
          </div>

          {tab === 'streams' && (
            <div className="flex gap-1.5">
              {(['all', 'active', 'scheduled', 'past'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setStreamFilter(f)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium capitalize ${
                    streamFilter === f
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-border bg-card'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: WORKSPACES */}
      {tab === 'workspaces' && (
        <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
          {filteredWorkspaces.map((ws) => (
            <div
              key={ws.id}
              data-testid={`admin-workspace-${ws.id}`}
              className="flex flex-col justify-between gap-4 p-4 lg:flex-row lg:items-center"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{ws.name}</span>
                  <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium capitalize text-primary">
                    {ws.planCode}
                  </span>
                  {ws.addons.map((a) => (
                    <span
                      key={a.kind}
                      className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium"
                    >
                      {a.kind} ×{a.quantity}
                    </span>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">
                  Owner: {ws.ownerEmail} · {ws.destinationCount} dest · {ws.streamCount} streams ·{' '}
                  {ws.keyCount} keys · Storage {formatBytes(ws.storageUsedBytes)} · Egress{' '}
                  {formatBytes(ws.egressBytes)}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label={`Plan for ${ws.name}`}
                  value={ws.planCode}
                  onChange={(e) =>
                    runAction(
                      () =>
                        adminUpdateWorkspacePlanAction({
                          workspaceId: ws.id,
                          planCode: e.target.value as (typeof PLAN_CODES)[number],
                          subscriptionStatus:
                            e.target.value === 'free'
                              ? 'none'
                              : (ws.subscriptionStatus === 'none'
                                  ? 'active'
                                  : (ws.subscriptionStatus as (typeof SUB_STATUSES)[number])),
                        }),
                      `Updated ${ws.name} to ${e.target.value} plan.`
                    )
                  }
                  className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-medium capitalize"
                >
                  {PLAN_CODES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>

                <select
                  aria-label={`Subscription status for ${ws.name}`}
                  value={ws.subscriptionStatus}
                  onChange={(e) =>
                    runAction(
                      () =>
                        adminUpdateWorkspacePlanAction({
                          workspaceId: ws.id,
                          planCode: ws.planCode as (typeof PLAN_CODES)[number],
                          subscriptionStatus: e.target.value as (typeof SUB_STATUSES)[number],
                        }),
                      `Updated ${ws.name} status to ${e.target.value}.`
                    )
                  }
                  className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs"
                >
                  {SUB_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => setAddonWsId(ws.id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium hover:bg-muted"
                >
                  <PackagePlus className="h-3.5 w-3.5" />
                  <span>Add-ons</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    runAction(
                      () => adminResetWorkspaceUsageAction(ws.id),
                      `Reset usage counters for ${ws.name}.`
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium hover:bg-muted"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset Usage</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    runAction(
                      () => adminDeleteWorkspaceAction(ws.id),
                      `Deleted workspace ${ws.name}.`
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-destructive hover:bg-muted"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 3: USERS */}
      {tab === 'users' && (
        <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
          {filteredUsers.map((u) => (
            <div
              key={u.id}
              className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-medium">{u.name || 'Unnamed'}</span>
                  <StatusBadge status={u.suspended ? 'failed' : 'connected'} />
                </div>
                <p className="text-xs text-muted-foreground">
                  {u.email} · Joined {new Date(u.createdAt).toLocaleDateString()}
                </p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  runAction(
                    () => adminToggleUserSuspendedAction({ userId: u.id, suspend: !u.suspended }),
                    u.suspended ? `Restored ${u.email}.` : `Suspended ${u.email}.`
                  )
                }
                className={`inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted ${
                  u.suspended ? 'text-emerald-600' : 'text-destructive'
                }`}
              >
                {u.suspended ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Restore</span>
                  </>
                ) : (
                  <>
                    <Ban className="h-3.5 w-3.5" />
                    <span>Suspend</span>
                  </>
                )}
              </button>
            </div>
          ))}
        </div>
      )}

      {/* TAB 4: STREAMS */}
      {tab === 'streams' && (
        <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
          {filteredStreams.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground">
              No streams match the current filter.
            </div>
          ) : (
            filteredStreams.map((s) => (
              <div
                key={s.id}
                className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate font-medium">{s.title}</span>
                    <StatusBadge status={s.status} />
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {s.workspaceName} · {s.source} · {s.quality}p
                    {s.failureReason ? ` · ${s.failureReason}` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {['starting', 'live'].includes(s.status) && (
                    <button
                      type="button"
                      onClick={() =>
                        runAction(
                          () => adminForceStopStreamAction(s.id),
                          `Sent force-stop to "${s.title}".`
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-destructive px-3 py-1.5 text-xs font-medium text-destructive-foreground"
                    >
                      <Square className="h-3.5 w-3.5" />
                      <span>Force Stop</span>
                    </button>
                  )}
                  {['draft', 'scheduled'].includes(s.status) && (
                    <button
                      type="button"
                      onClick={() =>
                        runAction(
                          () => adminCancelStreamAction(s.id),
                          `Cancelled "${s.title}".`
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium hover:bg-muted"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      <span>Cancel</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      runAction(
                        () => adminDeleteStreamAction(s.id),
                        `Deleted stream "${s.title}".`
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-destructive hover:bg-muted"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 5: PLANS & LIMITS */}
      {tab === 'plans' && (
        <div className="space-y-4">
          {planDrafts.map((plan, idx) => (
            <div key={plan.code} className="rounded-2xl border border-border bg-card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-semibold">{plan.name}</h2>
                  <p className="text-xs text-muted-foreground">Code: {plan.code}</p>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    runAction(
                      () =>
                        adminUpdatePlanAction({
                          code: plan.code as (typeof PLAN_CODES)[number],
                          priceMonthCents: plan.priceMonthCents,
                          priceYearCents: plan.priceYearCents,
                          maxDestinations: plan.maxDestinations,
                          maxHeight: plan.maxHeight === 1080 ? 1080 : 720,
                          seats: plan.seats,
                          storageBytes: plan.storageBytes,
                          bandwidthBytesMonth: plan.bandwidthBytesMonth,
                          prerecordedMaxSeconds: plan.prerecordedMaxSeconds,
                          liveSessionMaxSeconds: plan.liveSessionMaxSeconds,
                          streamKeys: plan.streamKeys,
                          studioGuests: plan.studioGuests,
                          scheduledCap: plan.scheduledCap,
                          allowedIngest: plan.allowedIngest as Array<
                            (typeof INGEST_PROTOCOLS)[number]
                          >,
                        }),
                      `Saved ${plan.name} plan limits.`
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-1.5 text-xs font-medium text-primary-foreground hover:opacity-90"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>Save {plan.name}</span>
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <label className="text-xs">
                  <span className="text-muted-foreground">Monthly ($ cents)</span>
                  <input
                    type="number"
                    value={plan.priceMonthCents}
                    onChange={(e) =>
                      setPlanDrafts((prev) =>
                        prev.map((p, i) =>
                          i === idx ? { ...p, priceMonthCents: Number(e.target.value) } : p
                        )
                      )
                    }
                    className="mt-1 w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-sm"
                  />
                </label>

                <label className="text-xs">
                  <span className="text-muted-foreground">Max Destinations</span>
                  <input
                    type="number"
                    aria-label={`${plan.name} max destinations`}
                    value={plan.maxDestinations}
                    onChange={(e) =>
                      setPlanDrafts((prev) =>
                        prev.map((p, i) =>
                          i === idx ? { ...p, maxDestinations: Number(e.target.value) } : p
                        )
                      )
                    }
                    className="mt-1 w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-sm"
                  />
                </label>

                <label className="text-xs">
                  <span className="text-muted-foreground">Stream Keys</span>
                  <input
                    type="number"
                    value={plan.streamKeys}
                    onChange={(e) =>
                      setPlanDrafts((prev) =>
                        prev.map((p, i) =>
                          i === idx ? { ...p, streamKeys: Number(e.target.value) } : p
                        )
                      )
                    }
                    className="mt-1 w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-sm"
                  />
                </label>

                <label className="text-xs">
                  <span className="text-muted-foreground">Max Quality</span>
                  <select
                    value={plan.maxHeight}
                    onChange={(e) =>
                      setPlanDrafts((prev) =>
                        prev.map((p, i) =>
                          i === idx ? { ...p, maxHeight: Number(e.target.value) } : p
                        )
                      )
                    }
                    className="mt-1 w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-sm"
                  >
                    <option value={720}>720p</option>
                    <option value={1080}>1080p</option>
                  </select>
                </label>

                <label className="text-xs">
                  <span className="text-muted-foreground">Seats</span>
                  <input
                    type="number"
                    value={plan.seats}
                    onChange={(e) =>
                      setPlanDrafts((prev) =>
                        prev.map((p, i) => (i === idx ? { ...p, seats: Number(e.target.value) } : p))
                      )
                    }
                    className="mt-1 w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-sm"
                  />
                </label>

                <label className="text-xs">
                  <span className="text-muted-foreground">Pre-recorded Max (sec)</span>
                  <input
                    type="number"
                    value={plan.prerecordedMaxSeconds}
                    onChange={(e) =>
                      setPlanDrafts((prev) =>
                        prev.map((p, i) =>
                          i === idx ? { ...p, prerecordedMaxSeconds: Number(e.target.value) } : p
                        )
                      )
                    }
                    className="mt-1 w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-sm"
                  />
                </label>

                <label className="text-xs">
                  <span className="text-muted-foreground">Live Session Max (sec)</span>
                  <input
                    type="number"
                    value={plan.liveSessionMaxSeconds}
                    onChange={(e) =>
                      setPlanDrafts((prev) =>
                        prev.map((p, i) =>
                          i === idx ? { ...p, liveSessionMaxSeconds: Number(e.target.value) } : p
                        )
                      )
                    }
                    className="mt-1 w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-sm"
                  />
                </label>

                <label className="text-xs">
                  <span className="text-muted-foreground">Scheduled Cap (blank = ∞)</span>
                  <input
                    type="number"
                    value={plan.scheduledCap ?? ''}
                    onChange={(e) =>
                      setPlanDrafts((prev) =>
                        prev.map((p, i) =>
                          i === idx
                            ? {
                                ...p,
                                scheduledCap: e.target.value === '' ? null : Number(e.target.value),
                              }
                            : p
                        )
                      )
                    }
                    className="mt-1 w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-sm"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span className="font-medium text-muted-foreground">Allowed Ingest:</span>
                {INGEST_PROTOCOLS.map((proto) => {
                  const checked = plan.allowedIngest.includes(proto);
                  return (
                    <label key={proto} className="inline-flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setPlanDrafts((prev) =>
                            prev.map((p, i) => {
                              if (i !== idx) return p;
                              const next = checked
                                ? p.allowedIngest.filter((x) => x !== proto)
                                : [...p.allowedIngest, proto];
                              return { ...p, allowedIngest: next.length > 0 ? next : ['rtmp'] };
                            })
                          )
                        }
                      />
                      <span className="uppercase">{proto}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 6: DESTINATIONS & MEDIA */}
      {tab === 'moderation' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="space-y-3">
            <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              <Radio className="h-4 w-4" />
              <span>Connected Destinations ({data.destinations.length})</span>
            </h2>
            <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
              {data.destinations.length === 0 ? (
                <p className="p-6 text-center text-sm text-muted-foreground">No destinations.</p>
              ) : (
                data.destinations.map((d) => (
                  <div key={d.id} className="flex items-center justify-between gap-2 p-3.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{d.displayName}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {d.workspaceName} · {d.rtmpUrl ?? d.platform}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        runAction(
                          () => adminDisconnectDestinationAction(d.id),
                          `Disconnected "${d.displayName}".`
                        )
                      }
                      className="shrink-0 rounded-lg border border-border px-2.5 py-1 text-xs font-medium text-destructive hover:bg-muted"
                    >
                      Disconnect
                    </button>
                  </div>
                ))
              )}
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              <Film className="h-4 w-4" />
              <span>Media Library ({data.media.length})</span>
            </h2>
            <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
              {data.media.length === 0 ? (
                <p className="p-6 text-center text-sm text-muted-foreground">No media files.</p>
              ) : (
                data.media.map((m) => (
                  <div key={m.id} className="flex items-center justify-between gap-2 p-3.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{m.filename}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {m.workspaceName} · {formatBytes(m.sizeBytes)} · {m.status}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        runAction(
                          () => adminDeleteMediaAction(m.id),
                          `Deleted media "${m.filename}".`
                        )
                      }
                      className="shrink-0 rounded-lg border border-border px-2.5 py-1 text-xs font-medium text-destructive hover:bg-muted"
                    >
                      Delete
                    </button>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      )}

      {/* Workspace Add-ons Modal */}
      {addonWs && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="addons-modal-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 id="addons-modal-title" className="text-lg font-semibold">
                Add-ons — {addonWs.name}
              </h2>
              <button
                type="button"
                onClick={() => setAddonWsId(null)}
                className="rounded-md p-1 text-muted-foreground hover:bg-muted"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {ADDON_KINDS.map((item) => {
                const current = addonWs.addons.find((a) => a.kind === item.kind)?.quantity ?? 0;
                return (
                  <div
                    key={item.kind}
                    className="flex items-center justify-between rounded-xl border border-border px-3 py-2"
                  >
                    <span className="text-sm font-medium">{item.label}</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busy || current === 0}
                        onClick={() =>
                          runAction(
                            () =>
                              adminSetWorkspaceAddonAction({
                                workspaceId: addonWs.id,
                                kind: item.kind,
                                quantity: Math.max(0, current - 1),
                              }),
                            `Updated ${item.label} to ${Math.max(0, current - 1)}.`
                          )
                        }
                        className="h-7 w-7 rounded-md border border-border text-sm font-bold hover:bg-muted disabled:opacity-40"
                      >
                        −
                      </button>
                      <span className="w-6 text-center text-sm font-semibold">{current}</span>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          runAction(
                            () =>
                              adminSetWorkspaceAddonAction({
                                workspaceId: addonWs.id,
                                kind: item.kind,
                                quantity: current + 1,
                              }),
                            `Granted ${item.label} (×${current + 1}).`
                          )
                        }
                        className="h-7 w-7 rounded-md border border-border text-sm font-bold hover:bg-muted"
                      >
                        +
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setAddonWsId(null)}
                className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
