'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Check, Copy, Link2, Loader2, Plus, Video } from 'lucide-react';
import {
  createStudioRoomAction,
  setInstantSlugAction,
} from '@/server/actions/studio';

export function StudioHubClient({
  instantRoom,
  recentRooms,
  maxGuests,
  planName,
  appUrl,
}: {
  instantRoom: {
    id: string;
    slug: string | null;
    inviteToken: string;
    livekitRoom: string;
  } | null;
  recentRooms: Array<{
    id: string;
    isInstant: boolean;
    slug: string | null;
    layout: string;
    orientation: string;
    createdAt: string;
  }>;
  maxGuests: number;
  planName: string;
  appUrl: string;
}) {
  const router = useRouter();
  const [slug, setSlug] = useState(instantRoom?.slug ?? '');
  const [editingSlug, setEditingSlug] = useState(false);
  const [slugInput, setSlugInput] = useState(instantRoom?.slug ?? '');
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const instantUrl = `${appUrl}/studio/${slug || instantRoom?.id || 'instant'}`;

  const handleSaveSlug = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const res = await setInstantSlugAction(slugInput);
      if (!res.ok) {
        setError(res.error ?? 'Could not update slug');
        return;
      }
      if (res.data) {
        setSlug(res.data.slug);
        setSlugInput(res.data.slug);
      }
      setEditingSlug(false);
      setNotice('Instant Studio link updated.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateRoom = async () => {
    setBusy(true);
    try {
      const res = await createStudioRoomAction();
      if (res.ok && res.data?.roomId) {
        router.push(`/studio/${res.data.roomId}`);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(instantUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Browser Studio</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Go live from your browser with up to {maxGuests} guests on the {planName} plan.
          </p>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={handleCreateRoom}
          className="inline-flex items-center gap-1.5 self-start rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-60 sm:self-auto"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
          <span>New Studio Room</span>
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300"
        >
          {notice}
        </div>
      )}

      {/* S25 Instant Studio Card */}
      {instantRoom && (
        <section className="space-y-4 rounded-2xl border border-border bg-card p-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Video className="h-4 w-4" />
                </span>
                <h2 className="text-lg font-semibold">Instant Studio</h2>
              </div>
              <p className="text-sm text-muted-foreground">
                Your permanent personal broadcast room.
              </p>
              <p className="font-mono text-xs text-muted-foreground">{instantUrl}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-muted"
              >
                {copied ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingSlug((v) => !v);
                  setError(null);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-muted"
              >
                <Link2 className="h-4 w-4" />
                <span>Customize Link</span>
              </button>
              <Link
                href={`/studio/${slug || instantRoom.id}`}
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
              >
                <span>Enter Studio</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          {editingSlug && (
            <form
              onSubmit={handleSaveSlug}
              className="flex flex-col gap-3 rounded-xl border border-border bg-muted/40 p-4 sm:flex-row sm:items-end"
            >
              <div className="flex-1">
                <label htmlFor="instant-slug" className="block text-xs font-medium">
                  Custom Instant Studio Slug (lowercase letters, digits, hyphens)
                </label>
                <input
                  id="instant-slug"
                  type="text"
                  value={slugInput}
                  onChange={(e) => setSlugInput(e.target.value)}
                  placeholder="my-live-show"
                  className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 font-mono text-sm"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setEditingSlug(false)}
                  className="rounded-lg border border-border px-3 py-2 text-sm hover:bg-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
                >
                  Save Link
                </button>
              </div>
            </form>
          )}
        </section>
      )}

      {/* Recent rooms */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          Studio Rooms
        </h2>
        <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
          {recentRooms.map((r) => (
            <Link
              key={r.id}
              href={`/studio/${r.slug || r.id}`}
              className="flex items-center justify-between p-4 transition hover:bg-muted/40"
            >
              <div>
                <p className="font-medium">
                  {r.isInstant ? `Instant Studio (${r.slug})` : `Studio Room`}
                </p>
                <p className="text-xs text-muted-foreground">
                  Layout: {r.layout} · {r.orientation}
                </p>
              </div>
              <span className="text-sm font-medium text-primary">Enter →</span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
