'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Plus,
  Radio,
  RefreshCw,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import {
  createStreamKeyAction,
  deleteStreamKeyAction,
  encoderGoLiveAction,
  endEncoderStreamAction,
  rotateStreamKeyAction,
  type ServerUrlsByProtocol,
  type StreamKeyDTO,
} from '@/server/actions/stream-keys';
import type { DestinationDTO } from '@/server/actions/destinations';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { StatusBadge } from './status-badge';
import { UpgradeModal } from './upgrade-modal';

const PROTOCOLS: Array<{ id: keyof ServerUrlsByProtocol; label: string }> = [
  { id: 'rtmp', label: 'RTMP' },
  { id: 'rtmps', label: 'RTMPS' },
  { id: 'srt', label: 'SRT' },
  { id: 'whip', label: 'WHIP' },
];

function formatHours(seconds: number): string {
  const hours = seconds / 3600;
  return hours === 1 ? '1 hour' : `${hours} hours`;
}

export function StreamKeysClient({
  initialKeys,
  serverUrls,
  destinations,
  maxStreamKeys,
  maxDestinations,
  allowedIngest,
  liveSessionMaxSeconds,
  maxHeight,
  planName,
  workspaceId,
}: {
  initialKeys: StreamKeyDTO[];
  serverUrls: ServerUrlsByProtocol;
  destinations: DestinationDTO[];
  maxStreamKeys: number;
  maxDestinations: number;
  allowedIngest: string[];
  liveSessionMaxSeconds: number;
  maxHeight: number;
  planName: string;
  workspaceId: string;
}) {
  const [keys, setKeys] = useState<StreamKeyDTO[]>(initialKeys);
  const [selectedKeyId, setSelectedKeyId] = useState<string>(initialKeys[0]?.id ?? '');
  const [protocol, setProtocol] = useState<keyof ServerUrlsByProtocol>('rtmp');
  const [revealed, setRevealed] = useState(false);
  const [copiedField, setCopiedField] = useState<'url' | 'key' | null>(null);

  const [title, setTitle] = useState('Live Encoder Broadcast');
  const [selectedDestIds, setSelectedDestIds] = useState<string[]>(
    destinations.slice(0, maxDestinations).map((d) => d.id)
  );
  const [quality, setQuality] = useState<720 | 1080>(720);

  const [createOpen, setCreateOpen] = useState(false);
  const [newKeyName, setNewKeyName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [upgradeTitle, setUpgradeTitle] = useState('Upgrade your plan');
  const [upgradeMessage, setUpgradeMessage] = useState('');
  const [requiredPlan, setRequiredPlan] = useState('basic');

  const selectedKey = keys.find((k) => k.id === selectedKeyId) ?? keys[0] ?? null;
  const primaryCount = keys.filter((k) => !k.isBackup).length;

  // Live signal + active stream status via Supabase Realtime + polling fallback
  useEffect(() => {
    const fetchSignal = async () => {
      try {
        const res = await fetch('/api/stream-keys/signal');
        if (!res.ok) return;
        const data = (await res.json()) as {
          keys: Array<{
            id: string;
            receiving: boolean;
            lastSeenAt: string | null;
            activeStream: StreamKeyDTO['activeStream'];
          }>;
        };
        setKeys((prev) =>
          prev.map((k) => {
            const u = data.keys.find((x) => x.id === k.id);
            return u
              ? {
                  ...k,
                  receiving: u.receiving,
                  lastSeenAt: u.lastSeenAt,
                  activeStream: u.activeStream,
                }
              : k;
          })
        );
      } catch {
        // ignore transient poll errors
      }
    };

    const supabase = getSupabaseBrowserClient();
    const channel = supabase
      ? supabase
          .channel(`encoder-signal-${workspaceId}`)
          .on(
            'postgres_changes',
            {
              event: 'UPDATE',
              schema: 'public',
              table: 'stream_keys',
              filter: `workspace_id=eq.${workspaceId}`,
            },
            () => void fetchSignal()
          )
          .on(
            'postgres_changes',
            {
              event: '*',
              schema: 'public',
              table: 'streams',
              filter: `workspace_id=eq.${workspaceId}`,
            },
            () => void fetchSignal()
          )
          .subscribe()
      : null;

    const timer = setInterval(() => void fetchSignal(), 2000);
    return () => {
      clearInterval(timer);
      if (channel && supabase) void supabase.removeChannel(channel);
    };
  }, [workspaceId]);

  const copyText = async (text: string, field: 'url' | 'key') => {
    await navigator.clipboard.writeText(text);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 1600);
  };

  const openCreateModal = () => {
    if (primaryCount >= maxStreamKeys) {
      setUpgradeTitle('Stream key limit reached');
      setUpgradeMessage(
        `Your ${planName} plan includes ${maxStreamKeys} stream key${maxStreamKeys === 1 ? '' : 's'}. Upgrade to create additional keys.`
      );
      setRequiredPlan(planName.toLowerCase() === 'free' ? 'standard' : 'professional');
      setUpgradeOpen(true);
      return;
    }
    setError(null);
    setCreateOpen(true);
  };

  const handleCreateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await createStreamKeyAction({ name: newKeyName });
      if (!res.ok) {
        if (res.code === 'STREAM_KEY_LIMIT') {
          setCreateOpen(false);
          setUpgradeTitle('Stream key limit reached');
          setUpgradeMessage(res.error ?? 'Stream key limit reached.');
          setRequiredPlan(res.requiredPlan ?? 'standard');
          setUpgradeOpen(true);
          return;
        }
        setError(res.error ?? 'Failed to create stream key');
        return;
      }
      if (res.data) {
        setKeys((prev) => [res.data!, ...prev]);
        setSelectedKeyId(res.data.id);
      }
      setNewKeyName('');
      setCreateOpen(false);
    } finally {
      setBusy(false);
    }
  };

  const handleRotate = async (id: string) => {
    setError(null);
    setBusy(true);
    try {
      const res = await rotateStreamKeyAction(id);
      if (!res.ok) {
        setError(res.error ?? 'Could not rotate key');
        return;
      }
      if (res.data) {
        setKeys((prev) =>
          prev.map((k) =>
            k.id === id ? { ...k, key: res.data!.key, receiving: false, lastSeenAt: null } : k
          )
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: string) => {
    setError(null);
    setBusy(true);
    try {
      const res = await deleteStreamKeyAction(id);
      if (!res.ok) {
        setError(res.error ?? 'Could not delete key');
        return;
      }
      setKeys((prev) => {
        const next = prev.filter((k) => k.id !== id);
        if (selectedKeyId === id) setSelectedKeyId(next[0]?.id ?? '');
        return next;
      });
    } finally {
      setBusy(false);
    }
  };

  const toggleDest = (id: string) => {
    setSelectedDestIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= maxDestinations) {
        setUpgradeTitle('Destination limit reached');
        setUpgradeMessage(
          `Your ${planName} plan allows up to ${maxDestinations} destinations per stream.`
        );
        setRequiredPlan('basic');
        setUpgradeOpen(true);
        return prev;
      }
      return [...prev, id];
    });
  };

  const handleGoLive = async () => {
    if (!selectedKey) return;
    setError(null);
    setBusy(true);
    try {
      const res = await encoderGoLiveAction({
        streamKeyId: selectedKey.id,
        title,
        destinationIds: selectedDestIds,
        quality,
      });
      if (!res.ok) {
        if (res.code) {
          setUpgradeTitle('Plan limit reached');
          setUpgradeMessage(res.error ?? 'Upgrade required.');
          setRequiredPlan(res.requiredPlan ?? 'basic');
          setUpgradeOpen(true);
          return;
        }
        setError(res.error ?? 'Failed to start broadcast');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleEndBroadcast = async () => {
    if (!selectedKey?.activeStream) return;
    setError(null);
    setBusy(true);
    try {
      const res = await endEncoderStreamAction(selectedKey.activeStream.id);
      if (!res.ok) {
        setError(res.error ?? 'Failed to end broadcast');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Encoder Streaming &amp; Stream Keys</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Connect OBS Studio, vMix, or hardware encoders. Max live session on {planName}:{' '}
            {formatHours(liveSessionMaxSeconds)}.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className="rounded-full border border-border bg-card px-3 py-1 text-xs font-medium">
            {primaryCount} of {maxStreamKeys} keys
          </span>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 focus-visible:outline-2 focus-visible:outline-primary"
          >
            <Plus className="h-4 w-4" />
            <span>New Stream Key</span>
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </div>
      )}

      {/* Key selector bar */}
      <div className="flex flex-wrap items-center gap-2">
        {keys.map((k) => (
          <button
            key={k.id}
            type="button"
            onClick={() => {
              setSelectedKeyId(k.id);
              setRevealed(false);
            }}
            className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-medium transition ${
              selectedKey?.id === k.id
                ? 'border-primary bg-primary/10 text-primary'
                : 'border-border bg-card hover:bg-muted'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                k.receiving ? 'animate-pulse bg-emerald-500' : 'bg-slate-400'
              }`}
            />
            <KeyRound className="h-3.5 w-3.5" />
            <span>{k.name}</span>
          </button>
        ))}
      </div>

      {selectedKey && (
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Credentials + Signal panel — Brushed Copper Metal Card */}
          <section className="metal metal-card space-y-5 p-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold">{selectedKey.name}</h2>
                <div
                  data-testid="encoder-signal"
                  data-receiving={String(selectedKey.receiving)}
                  className="mt-1 inline-flex items-center gap-2 text-xs font-medium"
                >
                  <span
                    className={`h-2.5 w-2.5 rounded-full ${
                      selectedKey.receiving ? 'animate-pulse bg-emerald-500' : 'bg-amber-400'
                    }`}
                  />
                  <span>
                    {selectedKey.receiving
                      ? 'Receiving encoder signal'
                      : 'Waiting for encoder signal'}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleRotate(selectedKey.id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Rotate</span>
                </button>
                {keys.length > 1 && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleDelete(selectedKey.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-destructive hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete</span>
                  </button>
                )}
              </div>
            </div>

            {/* Protocol tabs */}
            <div>
              <span className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Ingest Protocol
              </span>
              <div className="mt-2 flex flex-wrap gap-2">
                {PROTOCOLS.map((p) => {
                  const allowed = allowedIngest.includes(p.id);
                  const active = protocol === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        if (!allowed) {
                          setUpgradeTitle(`${p.label} Ingest`);
                          setUpgradeMessage(
                            `${p.label} ingest requires the Basic plan or higher. Free plan supports RTMP only.`
                          );
                          setRequiredPlan('basic');
                          setUpgradeOpen(true);
                          return;
                        }
                        setProtocol(p.id);
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium ${
                        active
                          ? 'border-primary bg-primary/10 text-primary'
                          : 'border-border hover:bg-muted'
                      }`}
                    >
                      <span>{p.label}</span>
                      {!allowed && <Lock className="h-3 w-3 text-muted-foreground" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Server URL */}
            <div>
              <label className="block text-xs font-semibold text-ink/80">
                Server URL ({protocol.toUpperCase()})
              </label>
              <div className="mt-1 flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={serverUrls[protocol]}
                  className="w-full rounded-xl border border-ink/20 bg-white/40 px-3 py-2 font-mono text-xs text-ink"
                />
                <button
                  type="button"
                  onClick={() => copyText(serverUrls[protocol], 'url')}
                  className="emerald-pill inline-flex shrink-0 items-center gap-1 px-3 py-2 text-xs font-medium"
                >
                  {copiedField === 'url' ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>{copiedField === 'url' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>

            {/* Stream Key (masked with reveal) */}
            <div>
              <label className="block text-xs font-semibold text-ink/80">Stream Key</label>
              <div className="mt-1 flex items-center gap-2">
                <input
                  type={revealed ? 'text' : 'password'}
                  readOnly
                  value={selectedKey.key}
                  className="w-full rounded-xl border border-ink/20 bg-white/40 px-3 py-2 font-mono text-xs tracking-wider text-ink"
                />
                <button
                  type="button"
                  onClick={() => setRevealed((r) => !r)}
                  className="rounded-full border border-ink/25 bg-white/30 p-2 text-ink hover:bg-white/50"
                  aria-label={revealed ? 'Hide stream key' : 'Reveal stream key'}
                >
                  {revealed ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => copyText(selectedKey.key, 'key')}
                  className="emerald-pill inline-flex shrink-0 items-center gap-1 px-3 py-2 text-xs font-medium"
                >
                  {copiedField === 'key' ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>{copiedField === 'key' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>
          </section>

          {/* Destinations + Go Live / End panel */}
          <section className="flex flex-col justify-between space-y-5 rounded-2xl border border-border bg-card p-6">
            {selectedKey.activeStream ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-semibold">Active Broadcast</h2>
                  <StatusBadge status={selectedKey.activeStream.status} />
                </div>
                <p className="text-sm font-medium">{selectedKey.activeStream.title}</p>
                {selectedKey.activeStream.maxEndAt && (
                  <p className="text-xs text-muted-foreground">
                    Session limit ends at{' '}
                    {new Date(selectedKey.activeStream.maxEndAt).toLocaleTimeString()}
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    type="button"
                    disabled={busy || selectedKey.activeStream.status === 'ending'}
                    onClick={handleEndBroadcast}
                    className="inline-flex items-center gap-2 rounded-lg bg-destructive px-4 py-2 text-sm font-medium text-destructive-foreground hover:opacity-90 disabled:opacity-60"
                  >
                    {busy ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Square className="h-4 w-4" />
                    )}
                    <span>End Broadcast</span>
                  </button>
                  <Link
                    href={`/streams/${selectedKey.activeStream.id}`}
                    className="rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-muted"
                  >
                    View Stream Details
                  </Link>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <h2 className="text-lg font-semibold">Broadcast Settings</h2>

                <div>
                  <label htmlFor="encoder-title" className="block text-sm font-medium">
                    Broadcast Title
                  </label>
                  <input
                    id="encoder-title"
                    type="text"
                    maxLength={100}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-primary"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">Destinations</span>
                    <span className="text-xs text-muted-foreground">
                      {selectedDestIds.length} of {maxDestinations}
                    </span>
                  </div>

                  {destinations.length === 0 ? (
                    <div className="mt-2 rounded-xl border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                      No destinations connected.{' '}
                      <Link href="/destinations" className="text-primary underline">
                        Add Custom RTMP
                      </Link>
                    </div>
                  ) : (
                    <div className="mt-2 space-y-2">
                      {destinations.map((d) => {
                        const checked = selectedDestIds.includes(d.id);
                        return (
                          <label
                            key={d.id}
                            className={`flex cursor-pointer items-center justify-between rounded-xl border px-3 py-2 text-sm ${
                              checked
                                ? 'border-primary bg-primary/5'
                                : 'border-border hover:bg-muted/50'
                            }`}
                          >
                            <span className="flex items-center gap-2.5">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleDest(d.id)}
                              />
                              <Radio className="h-3.5 w-3.5 text-primary" />
                              <span className="font-medium">{d.displayName}</span>
                            </span>
                            <StatusBadge status={d.status} />
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setQuality(720)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                      quality === 720 ? 'border-primary bg-primary/10 text-primary' : 'border-border'
                    }`}
                  >
                    720p
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (maxHeight < 1080) {
                        setUpgradeTitle('1080p Full HD');
                        setUpgradeMessage('1080p Full HD requires the Standard plan or higher.');
                        setRequiredPlan('standard');
                        setUpgradeOpen(true);
                        return;
                      }
                      setQuality(1080);
                    }}
                    className={`inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-medium ${
                      quality === 1080
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-border'
                    }`}
                  >
                    <span>1080p</span>
                    {maxHeight < 1080 && <Lock className="h-3 w-3 text-muted-foreground" />}
                  </button>
                </div>

                <div className="pt-2">
                  <button
                    type="button"
                    disabled={busy || !selectedKey.receiving || selectedDestIds.length === 0}
                    onClick={handleGoLive}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-primary"
                  >
                    {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                    <span>
                      {selectedKey.receiving ? 'Go Live' : 'Waiting for Encoder Signal...'}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* Create Stream Key Modal */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-key-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 id="create-key-title" className="text-lg font-semibold">
                Create Stream Key
              </h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-md p-1 text-muted-foreground hover:bg-muted"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreateKey} className="mt-4 space-y-4">
              <div>
                <label htmlFor="new-key-name" className="block text-sm font-medium">
                  Key Name
                </label>
                <input
                  id="new-key-name"
                  type="text"
                  required
                  value={newKeyName}
                  onChange={(e) => setNewKeyName(e.target.value)}
                  placeholder="Studio OBS Rig"
                  className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-primary"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
                >
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>Create Key</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <UpgradeModal
        open={upgradeOpen}
        onClose={() => setUpgradeOpen(false)}
        title={upgradeTitle}
        message={upgradeMessage}
        requiredPlan={requiredPlan}
      />
    </div>
  );
}
