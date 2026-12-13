'use client';

import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ExternalLink, Loader2, Plus, Radio, RefreshCw, Trash2, Tv, X } from 'lucide-react';
import {
  addCustomRtmpAction,
  disconnectDestinationAction,
  type DestinationDTO,
} from '@/server/actions/destinations';
import { StatusBadge } from './status-badge';
import { UpgradeModal } from './upgrade-modal';

const OAUTH_PLATFORMS = [
  {
    id: 'youtube',
    name: 'YouTube',
    subtitle: 'Connect a YouTube channel via Google OAuth',
    accent: 'text-red-600 bg-red-500/10',
  },
  {
    id: 'facebook',
    name: 'Facebook Pages',
    subtitle: 'Stream live to your Facebook Pages',
    accent: 'text-blue-600 bg-blue-500/10',
  },
  {
    id: 'twitch',
    name: 'Twitch',
    subtitle: 'Connect your Twitch channel & stream key',
    accent: 'text-purple-600 bg-purple-500/10',
  },
] as const;

export function DestinationsClient({
  initialDestinations,
  maxDestinations,
  planName,
}: {
  initialDestinations: DestinationDTO[];
  maxDestinations: number;
  planName: string;
}) {
  const searchParams = useSearchParams();
  const connectedParam = searchParams.get('connected');
  const errorParam = searchParams.get('error');

  const [items, setItems] = useState<DestinationDTO[]>(initialDestinations);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [rtmpModalOpen, setRtmpModalOpen] = useState(false);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [upgradeMessage, setUpgradeMessage] = useState('');
  const [requiredPlan, setRequiredPlan] = useState('basic');

  const [displayName, setDisplayName] = useState('');
  const [rtmpUrl, setRtmpUrl] = useState('');
  const [streamKey, setStreamKey] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const atLimit = items.length >= maxDestinations;

  const openAddPlatform = () => {
    if (atLimit) {
      setUpgradeMessage(
        `Your ${planName} plan allows up to ${maxDestinations} connected destinations. Upgrade to add more.`
      );
      setRequiredPlan('basic');
      setUpgradeOpen(true);
      return;
    }
    setError(null);
    setPickerOpen(true);
  };

  const openRtmpModal = () => {
    setPickerOpen(false);
    if (atLimit) {
      setUpgradeMessage(
        `Your ${planName} plan allows up to ${maxDestinations} connected destinations. Upgrade to add more.`
      );
      setRequiredPlan('basic');
      setUpgradeOpen(true);
      return;
    }
    setError(null);
    setRtmpModalOpen(true);
  };

  const handleAddRtmp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await addCustomRtmpAction({ displayName, rtmpUrl, streamKey });
      if (!res.ok) {
        if (res.code === 'DESTINATION_LIMIT') {
          setRtmpModalOpen(false);
          setUpgradeMessage(res.error ?? 'Destination limit reached.');
          setRequiredPlan(res.requiredPlan ?? 'basic');
          setUpgradeOpen(true);
          return;
        }
        setError(res.error ?? 'Failed to add destination');
        return;
      }
      if (res.data) {
        setItems((prev) => [res.data!, ...prev]);
      }
      setDisplayName('');
      setRtmpUrl('');
      setStreamKey('');
      setRtmpModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleDisconnect = async (id: string) => {
    const res = await disconnectDestinationAction(id);
    if (res.ok) {
      setItems((prev) => prev.filter((d) => d.id !== id));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Social Platforms &amp; RTMP</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Connect YouTube, Facebook Pages, Twitch, or any Custom RTMP server.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="rounded-full border border-border bg-card px-3 py-1 text-xs font-medium">
            {items.length} of {maxDestinations} used
          </span>
          <button
            type="button"
            onClick={openRtmpModal}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3.5 py-2 text-sm font-medium hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary"
          >
            <Radio className="h-4 w-4" />
            <span>Add Custom RTMP</span>
          </button>
          <button
            type="button"
            onClick={openAddPlatform}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 focus-visible:outline-2 focus-visible:outline-primary"
          >
            <Plus className="h-4 w-4" />
            <span>Add Platform</span>
          </button>
        </div>
      </div>

      {connectedParam && (
        <div
          role="status"
          className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300"
        >
          Successfully connected {connectedParam}.
        </div>
      )}

      {errorParam && (
        <div
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {errorParam}
        </div>
      )}

      {items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Radio className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-lg font-semibold">No destinations connected yet</h2>
          <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
            Connect YouTube, Facebook Pages, Twitch, or a Custom RTMP server to start multistreaming.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
            <button
              type="button"
              onClick={openAddPlatform}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
            >
              <Plus className="h-4 w-4" />
              <span>Add Platform</span>
            </button>
            <button
              type="button"
              onClick={openRtmpModal}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-muted"
            >
              <span>Add Custom RTMP</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
          {items.map((dest) => {
            const isOAuth = ['youtube', 'facebook', 'twitch'].includes(dest.platform);
            return (
              <div
                key={dest.id}
                className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-medium">{dest.displayName}</span>
                    <span className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium uppercase text-muted-foreground">
                      {dest.platform.replace('_', ' ')}
                    </span>
                    <StatusBadge status={dest.status} />
                  </div>
                  <p className="mt-0.5 truncate font-mono text-xs text-muted-foreground">
                    {dest.rtmpUrl ?? `${dest.platform} (${dest.targetKind})`}
                  </p>
                  {dest.lastError && (
                    <p className="mt-1 text-xs text-destructive">{dest.lastError}</p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {dest.status === 'expired' && isOAuth ? (
                    <a
                      href={`/api/oauth/${dest.platform}/start`}
                      className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:opacity-90"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>Reconnect</span>
                    </a>
                  ) : (
                    <span className="text-xs text-muted-foreground">
                      {isOAuth ? 'Token encrypted' : 'Key encrypted'}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDisconnect(dest.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-destructive hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Disconnect</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* S06 Add Platform Modal */}
      {pickerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-platform-title"
        >
          <div className="w-full max-w-lg rounded-2xl border border-border bg-card p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 id="add-platform-title" className="text-lg font-semibold">
                Connect a Streaming Platform
              </h2>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                className="rounded-md p-1 text-muted-foreground hover:bg-muted"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {OAUTH_PLATFORMS.map((p) => (
                <a
                  key={p.id}
                  href={`/api/oauth/${p.id}/start`}
                  className="flex flex-col justify-between rounded-xl border border-border p-4 transition hover:border-primary/50 hover:bg-muted/40"
                >
                  <div>
                    <div
                      className={`inline-flex h-9 w-9 items-center justify-center rounded-lg ${p.accent}`}
                    >
                      <Tv className="h-4 w-4" />
                    </div>
                    <p className="mt-3 font-semibold">{p.name}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">{p.subtitle}</p>
                  </div>
                  <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-primary">
                    <span>Connect</span>
                    <ExternalLink className="h-3 w-3" />
                  </span>
                </a>
              ))}

              <button
                type="button"
                onClick={openRtmpModal}
                className="flex flex-col justify-between rounded-xl border border-border p-4 text-left transition hover:border-primary/50 hover:bg-muted/40"
              >
                <div>
                  <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Radio className="h-4 w-4" />
                  </div>
                  <p className="mt-3 font-semibold">Custom RTMP</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Stream to any RTMP or RTMPS ingest URL
                  </p>
                </div>
                <span className="mt-3 text-xs font-medium text-primary">Configure RTMP →</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* S07 Custom RTMP Modal */}
      {rtmpModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="custom-rtmp-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 id="custom-rtmp-title" className="text-lg font-semibold">
                Add Custom RTMP Destination
              </h2>
              <button
                type="button"
                onClick={() => setRtmpModalOpen(false)}
                className="rounded-md p-1 text-muted-foreground hover:bg-muted"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {error && (
              <div
                role="alert"
                className="mt-3 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleAddRtmp} className="mt-4 space-y-4">
              <div>
                <label htmlFor="rtmp-name" className="block text-sm font-medium">
                  Destination Name
                </label>
                <input
                  id="rtmp-name"
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="My RTMP Server"
                  className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-primary"
                />
              </div>

              <div>
                <label htmlFor="rtmp-url" className="block text-sm font-medium">
                  Server URL
                </label>
                <input
                  id="rtmp-url"
                  type="text"
                  required
                  value={rtmpUrl}
                  onChange={(e) => setRtmpUrl(e.target.value)}
                  placeholder="rtmp://localhost:1936/live"
                  className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 font-mono text-sm focus-visible:outline-2 focus-visible:outline-primary"
                />
              </div>

              <div>
                <label htmlFor="rtmp-key" className="block text-sm font-medium">
                  Stream Key
                </label>
                <input
                  id="rtmp-key"
                  type="password"
                  required
                  value={streamKey}
                  onChange={(e) => setStreamKey(e.target.value)}
                  placeholder="••••••••••••"
                  className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 font-mono text-sm focus-visible:outline-2 focus-visible:outline-primary"
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  Stored encrypted at rest and never sent back to the browser.
                </p>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRtmpModalOpen(false)}
                  className="rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-60"
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>Save Destination</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <UpgradeModal
        open={upgradeOpen}
        onClose={() => setUpgradeOpen(false)}
        title="Destination limit reached"
        message={upgradeMessage}
        requiredPlan={requiredPlan}
      />
    </div>
  );
}
