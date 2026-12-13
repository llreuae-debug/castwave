'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ExternalLink, Plus, Radio, Save, Trash2 } from 'lucide-react';
import {
  createWatchPageAction,
  deleteWatchPageAction,
  updateWatchPageAction,
  type WatchPageDTO,
} from '@/server/actions/watch-pages';
import type { HostedVideoDTO } from '@/server/actions/videos';
import type { CollectionDTO } from '@/server/actions/collections';

export function WatchPagesClient({
  initialPages,
  videos,
  collections,
}: {
  initialPages: WatchPageDTO[];
  videos: HostedVideoDTO[];
  collections: CollectionDTO[];
}) {
  const router = useRouter();
  const [pages, setPages] = useState(initialPages);
  const [selectedId, setSelectedId] = useState<string | null>(initialPages[0]?.id ?? null);

  const [newTitle, setNewTitle] = useState('');
  const [newSlug, setNewSlug] = useState('');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const selected = pages.find((p) => p.id === selectedId) ?? null;

  const updateSelected = (patch: Partial<WatchPageDTO>) => {
    if (!selected) return;
    setPages((prev) => prev.map((p) => (p.id === selected.id ? { ...p, ...patch } : p)));
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setError(null);
    try {
      const slug = newSlug
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-');
      const created = await createWatchPageAction({
        title: newTitle.trim(),
        slug,
        offlineMode: 'countdown',
      });
      const next: WatchPageDTO = {
        id: created.id,
        workspaceId: '',
        slug: created.slug,
        title: newTitle.trim(),
        offlineMode: 'countdown',
        offlineVideoId: null,
        offlineCollectionId: null,
        branding: { showChat: true, showPolls: true, showShop: false, showDonate: true },
        createdAt: new Date().toISOString(),
      };
      setPages((prev) => [next, ...prev]);
      setSelectedId(created.id);
      setNewTitle('');
      setNewSlug('');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create watch page');
    } finally {
      setCreating(false);
    }
  };

  const handleSave = async () => {
    if (!selected) return;
    setSaving(true);
    setError(null);
    try {
      await updateWatchPageAction({
        id: selected.id,
        slug: selected.slug,
        title: selected.title,
        offlineMode: selected.offlineMode,
        offlineVideoId: selected.offlineVideoId,
        offlineCollectionId: selected.offlineCollectionId,
        branding: {
          tagline: selected.branding.tagline ?? '',
          offlineImageUrl: selected.branding.offlineImageUrl ?? '',
          showChat: selected.branding.showChat ?? true,
          showPolls: selected.branding.showPolls ?? true,
          showShop: selected.branding.showShop ?? false,
          showDonate: selected.branding.showDonate ?? true,
        },
      });
      setSavedMsg('Saved');
      setTimeout(() => setSavedMsg(null), 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    await deleteWatchPageAction(id);
    const remaining = pages.filter((p) => p.id !== id);
    setPages(remaining);
    if (selectedId === id) setSelectedId(remaining[0]?.id ?? null);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="heading-display text-2xl sm:text-3xl">Watch Pages</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Create branded private-URL streaming pages at <code className="text-copper-200">/your-slug</code> with live player, offline countdown or replay, chat, polls, and donations.
        </p>
      </div>

      <form onSubmit={handleCreate} className="emerald-tile flex flex-wrap items-end gap-3 p-4">
        <div className="min-w-[180px] flex-1">
          <label className="mb-1 block text-[11px] uppercase tracking-wider text-copper-300">
            Page Title
          </label>
          <input
            type="text"
            required
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Castwave Live Stage"
            className="w-full rounded-xl border border-border bg-bg-deep px-3.5 py-2 text-sm text-foreground"
          />
        </div>
        <div className="min-w-[180px] flex-1">
          <label className="mb-1 block text-[11px] uppercase tracking-wider text-copper-300">
            URL Slug
          </label>
          <input
            type="text"
            required
            value={newSlug}
            onChange={(e) => setNewSlug(e.target.value)}
            placeholder="live-stage"
            className="w-full rounded-xl border border-border bg-bg-deep px-3.5 py-2 text-sm text-foreground"
          />
        </div>
        <button
          type="submit"
          disabled={creating}
          className="metal copper-pill inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold"
        >
          <Plus className="h-4 w-4" />
          <span>{creating ? 'Creating…' : 'Create Watch Page'}</span>
        </button>
      </form>

      {error && <p className="text-xs text-red-400">{error}</p>}

      {pages.length === 0 ? (
        <div className="emerald-tile flex flex-col items-center justify-center gap-2 p-12 text-center">
          <Radio className="h-10 w-10 text-copper-300" strokeWidth={1.4} />
          <p className="heading-display text-base">No watch pages yet</p>
          <p className="text-xs text-muted-foreground">
            Create a branded watch page above to stream directly to your own URL without any social platform.
          </p>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-2 lg:col-span-4">
            {pages.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedId(p.id)}
                className={`emerald-tile flex w-full items-center justify-between p-4 text-left transition ${
                  p.id === selectedId ? 'ring-1 ring-copper-300' : 'opacity-85 hover:opacity-100'
                }`}
              >
                <div>
                  <p className="text-sm font-medium text-foreground">{p.title}</p>
                  <p className="text-xs text-copper-300">/{p.slug}</p>
                </div>
                <span className="emerald-pill px-2 py-0.5 text-[10px] uppercase">
                  {p.offlineMode}
                </span>
              </button>
            ))}
          </div>

          {selected && (
            <div className="emerald-tile space-y-5 p-5 lg:col-span-8">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                <div>
                  <h2 className="heading-display text-lg">{selected.title}</h2>
                  <Link
                    href={`/${selected.slug}`}
                    target="_blank"
                    className="inline-flex items-center gap-1 text-xs text-copper-200 hover:underline"
                  >
                    /{selected.slug} <ExternalLink className="h-3 w-3" />
                  </Link>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleSave()}
                    disabled={saving}
                    className="metal copper-pill inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold"
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>{saving ? 'Saving…' : savedMsg ?? 'Save'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(selected.id)}
                    className="rounded-lg p-1.5 text-muted-foreground hover:text-red-400"
                    aria-label="Delete watch page"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs uppercase tracking-wider text-copper-300">
                    Title
                  </label>
                  <input
                    type="text"
                    value={selected.title}
                    onChange={(e) => updateSelected({ title: e.target.value })}
                    className="w-full rounded-xl border border-border bg-bg-deep px-3 py-2 text-sm text-foreground"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs uppercase tracking-wider text-copper-300">
                    Slug
                  </label>
                  <input
                    type="text"
                    value={selected.slug}
                    onChange={(e) => updateSelected({ slug: e.target.value })}
                    className="w-full rounded-xl border border-border bg-bg-deep px-3 py-2 text-sm text-foreground"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs uppercase tracking-wider text-copper-300">
                  Tagline
                </label>
                <input
                  type="text"
                  value={selected.branding.tagline ?? ''}
                  onChange={(e) =>
                    updateSelected({
                      branding: { ...selected.branding, tagline: e.target.value },
                    })
                  }
                  placeholder="Weekly live broadcasts & on-demand replays"
                  className="w-full rounded-xl border border-border bg-bg-deep px-3 py-2 text-sm text-foreground"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs uppercase tracking-wider text-copper-300">
                    Offline Display Mode
                  </label>
                  <select
                    value={selected.offlineMode}
                    onChange={(e) =>
                      updateSelected({
                        offlineMode: e.target.value as WatchPageDTO['offlineMode'],
                      })
                    }
                    className="w-full rounded-xl border border-border bg-bg-deep px-3 py-2 text-sm text-foreground"
                  >
                    <option value="countdown">Countdown to Next Stream</option>
                    <option value="video">Featured Hosted Video</option>
                    <option value="collection">Video Collection</option>
                    <option value="image">Branded Offline Image</option>
                  </select>
                </div>

                {selected.offlineMode === 'video' && (
                  <div>
                    <label className="mb-1 block text-xs uppercase tracking-wider text-copper-300">
                      Featured Video
                    </label>
                    <select
                      value={selected.offlineVideoId ?? ''}
                      onChange={(e) =>
                        updateSelected({ offlineVideoId: e.target.value || null })
                      }
                      className="w-full rounded-xl border border-border bg-bg-deep px-3 py-2 text-sm text-foreground"
                    >
                      <option value="">Select a video…</option>
                      {videos.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.title}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {selected.offlineMode === 'collection' && (
                  <div>
                    <label className="mb-1 block text-xs uppercase tracking-wider text-copper-300">
                      Featured Collection
                    </label>
                    <select
                      value={selected.offlineCollectionId ?? ''}
                      onChange={(e) =>
                        updateSelected({ offlineCollectionId: e.target.value || null })
                      }
                      className="w-full rounded-xl border border-border bg-bg-deep px-3 py-2 text-sm text-foreground"
                    >
                      <option value="">Select a collection…</option>
                      {collections.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.layout})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {selected.offlineMode === 'image' && (
                  <div>
                    <label className="mb-1 block text-xs uppercase tracking-wider text-copper-300">
                      Offline Image URL
                    </label>
                    <input
                      type="url"
                      value={selected.branding.offlineImageUrl ?? ''}
                      onChange={(e) =>
                        updateSelected({
                          branding: { ...selected.branding, offlineImageUrl: e.target.value },
                        })
                      }
                      placeholder="https://..."
                      className="w-full rounded-xl border border-border bg-bg-deep px-3 py-2 text-sm text-foreground"
                    />
                  </div>
                )}
              </div>

              <div>
                <p className="mb-2 text-xs uppercase tracking-wider text-copper-300">
                  Interactive Tabs Shown on Watch Page
                </p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {(
                    [
                      ['showChat', 'Live Chat'],
                      ['showPolls', 'Polls'],
                      ['showDonate', 'Donate'],
                      ['showShop', 'Shop'],
                    ] as const
                  ).map(([key, label]) => (
                    <label
                      key={key}
                      className="flex items-center gap-2 rounded-xl border border-border bg-bg-deep/60 px-3 py-2 text-xs text-foreground"
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(selected.branding[key] ?? (key !== 'showShop'))}
                        onChange={(e) =>
                          updateSelected({
                            branding: { ...selected.branding, [key]: e.target.checked },
                          })
                        }
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
