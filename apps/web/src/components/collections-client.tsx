'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Code2,
  ExternalLink,
  Layers,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  addCollectionItemAction,
  createCollectionAction,
  deleteCollectionAction,
  removeCollectionItemAction,
  reorderCollectionAction,
  updateCollectionAction,
  type CollectionDTO,
} from '@/server/actions/collections';
import type { HostedVideoDTO } from '@/server/actions/videos';

const LAYOUTS: Array<{ value: CollectionDTO['layout']; label: string; desc: string }> = [
  { value: 'playlist', label: 'Playlist', desc: 'Main player with side queue' },
  { value: 'gallery', label: 'Gallery', desc: 'Featured player + thumbnail strip' },
  { value: 'grid', label: 'Grid', desc: 'Responsive video card grid' },
  { value: 'catalog', label: 'Catalog', desc: 'Netflix-style horizontal rows' },
];

export function CollectionsClient({
  initialCollections,
  videos,
}: {
  initialCollections: CollectionDTO[];
  videos: HostedVideoDTO[];
}) {
  const router = useRouter();
  const [collections, setCollections] = useState(initialCollections);
  const [selectedId, setSelectedId] = useState<string | null>(initialCollections[0]?.id ?? null);
  const [newName, setNewName] = useState('');
  const [newLayout, setNewLayout] = useState<CollectionDTO['layout']>('playlist');
  const [creating, setCreating] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [addVideoId, setAddVideoId] = useState(videos[0]?.id ?? '');

  const selected = collections.find((c) => c.id === selectedId) ?? null;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setCreating(true);
    try {
      const created = await createCollectionAction({ name: newName.trim(), layout: newLayout });
      setNewName('');
      setSelectedId(created.id);
      router.refresh();
      const next: CollectionDTO = {
        id: created.id,
        workspaceId: '',
        name: newName.trim(),
        layout: newLayout,
        embedToken: created.embedToken,
        theme: {},
        items: [],
        createdAt: new Date().toISOString(),
      };
      setCollections((prev) => [next, ...prev]);
    } finally {
      setCreating(false);
    }
  };

  const handleLayoutChange = async (col: CollectionDTO, layout: CollectionDTO['layout']) => {
    setCollections((prev) => prev.map((c) => (c.id === col.id ? { ...c, layout } : c)));
    await updateCollectionAction({ id: col.id, name: col.name, layout });
  };

  const handleAddVideo = async () => {
    if (!selected || !addVideoId) return;
    const vid = videos.find((v) => v.id === addVideoId);
    if (!vid || selected.items.some((i) => i.videoId === addVideoId)) return;
    await addCollectionItemAction(selected.id, addVideoId);
    setCollections((prev) =>
      prev.map((c) =>
        c.id === selected.id
          ? {
              ...c,
              items: [
                ...c.items,
                {
                  id: `tmp-${addVideoId}`,
                  videoId: vid.id,
                  position: c.items.length,
                  title: vid.title,
                  visibility: vid.visibility,
                  hasPassword: vid.hasPassword,
                  emailGate: vid.emailGate,
                },
              ],
            }
          : c
      )
    );
  };

  const handleRemoveVideo = async (collectionId: string, videoId: string) => {
    await removeCollectionItemAction(collectionId, videoId);
    setCollections((prev) =>
      prev.map((c) =>
        c.id === collectionId
          ? { ...c, items: c.items.filter((i) => i.videoId !== videoId) }
          : c
      )
    );
  };

  const moveItem = async (col: CollectionDTO, idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= col.items.length) return;
    const nextItems = col.items.slice();
    const [moved] = nextItems.splice(idx, 1);
    if (!moved) return;
    nextItems.splice(target, 0, moved);
    setCollections((prev) =>
      prev.map((c) => (c.id === col.id ? { ...c, items: nextItems } : c))
    );
    await reorderCollectionAction(
      col.id,
      nextItems.map((i) => i.videoId)
    );
  };

  const handleDelete = async (id: string) => {
    await deleteCollectionAction(id);
    const remaining = collections.filter((c) => c.id !== id);
    setCollections(remaining);
    if (selectedId === id) setSelectedId(remaining[0]?.id ?? null);
  };

  const copyEmbed = (col: CollectionDTO) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const snippet = `<iframe src="${origin}/embed/c/${col.embedToken}" width="100%" height="600" style="border:0;border-radius:16px" allowfullscreen></iframe>`;
    void navigator.clipboard.writeText(snippet);
    setCopiedId(col.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="heading-display text-2xl sm:text-3xl">Collections</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Organize hosted videos into playlists, galleries, grids, or Netflix-style catalogs with one-line embeds.
        </p>
      </div>

      <form
        onSubmit={handleCreate}
        className="emerald-tile flex flex-wrap items-end gap-3 p-4"
      >
        <div className="min-w-[200px] flex-1">
          <label className="mb-1 block text-[11px] uppercase tracking-wider text-copper-300">
            New Collection Name
          </label>
          <input
            type="text"
            required
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Season 1 Replays"
            className="w-full rounded-xl border border-border bg-bg-deep px-3.5 py-2 text-sm text-foreground"
          />
        </div>
        <div className="w-44">
          <label className="mb-1 block text-[11px] uppercase tracking-wider text-copper-300">
            Layout
          </label>
          <select
            value={newLayout}
            onChange={(e) => setNewLayout(e.target.value as CollectionDTO['layout'])}
            className="w-full rounded-xl border border-border bg-bg-deep px-3 py-2 text-sm text-foreground"
          >
            {LAYOUTS.map((l) => (
              <option key={l.value} value={l.value}>
                {l.label}
              </option>
            ))}
          </select>
        </div>
        <button
          type="submit"
          disabled={creating}
          className="metal copper-pill inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold"
        >
          <Plus className="h-4 w-4" />
          <span>{creating ? 'Creating…' : 'Create Collection'}</span>
        </button>
      </form>

      {collections.length === 0 ? (
        <div className="emerald-tile flex flex-col items-center justify-center gap-2 p-12 text-center">
          <Layers className="h-10 w-10 text-copper-300" strokeWidth={1.4} />
          <p className="heading-display text-base">No collections yet</p>
          <p className="text-xs text-muted-foreground">
            Create your first playlist, gallery, grid, or catalog above.
          </p>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-2 lg:col-span-4">
            {collections.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedId(c.id)}
                className={`emerald-tile flex w-full items-center justify-between p-4 text-left transition ${
                  c.id === selectedId ? 'ring-1 ring-copper-300' : 'opacity-85 hover:opacity-100'
                }`}
              >
                <div>
                  <p className="text-sm font-medium text-foreground">{c.name}</p>
                  <p className="text-xs text-copper-300">
                    {c.layout} · {c.items.length} videos
                  </p>
                </div>
                <span className="emerald-pill px-2 py-0.5 text-[10px] uppercase">{c.layout}</span>
              </button>
            ))}
          </div>

          {selected && (
            <div className="emerald-tile space-y-5 p-5 lg:col-span-8">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                <div>
                  <h2 className="heading-display text-lg">{selected.name}</h2>
                  <p className="text-xs text-muted-foreground">
                    Embed token: <code className="text-copper-200">{selected.embedToken}</code>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => copyEmbed(selected)}
                    className="emerald-pill inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
                  >
                    {copiedId === selected.id ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" /> Copied Embed
                      </>
                    ) : (
                      <>
                        <Code2 className="h-3.5 w-3.5" /> Copy Embed
                      </>
                    )}
                  </button>
                  <a
                    href={`/embed/c/${selected.embedToken}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="emerald-pill inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
                  >
                    <ExternalLink className="h-3.5 w-3.5" /> Preview
                  </a>
                  <button
                    type="button"
                    onClick={() => handleDelete(selected.id)}
                    className="rounded-lg p-1.5 text-muted-foreground hover:text-red-400"
                    aria-label="Delete collection"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div>
                <p className="mb-2 text-xs uppercase tracking-wider text-copper-300">
                  Layout Style
                </p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {LAYOUTS.map((l) => (
                    <button
                      key={l.value}
                      type="button"
                      onClick={() => void handleLayoutChange(selected, l.value)}
                      className={`rounded-xl border p-3 text-left transition ${
                        selected.layout === l.value
                          ? 'border-copper-300 bg-bg-deep'
                          : 'border-border bg-bg-deep/40 hover:border-copper-400/50'
                      }`}
                    >
                      <p className="text-xs font-semibold text-foreground">{l.label}</p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">{l.desc}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <p className="text-xs uppercase tracking-wider text-copper-300">
                  Videos in Collection
                </p>
                <div className="flex gap-2">
                  <select
                    value={addVideoId}
                    onChange={(e) => setAddVideoId(e.target.value)}
                    className="flex-1 rounded-xl border border-border bg-bg-deep px-3 py-2 text-xs text-foreground"
                  >
                    <option value="">Select a hosted video…</option>
                    {videos.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.title}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => void handleAddVideo()}
                    className="metal copper-pill px-4 py-2 text-xs font-semibold"
                  >
                    Add Video
                  </button>
                </div>

                {selected.items.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                    Add hosted videos above to populate this collection.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {selected.items.map((item, idx) => (
                      <div
                        key={item.videoId}
                        className="flex items-center justify-between rounded-xl border border-border bg-bg-deep/60 px-3.5 py-2.5"
                      >
                        <div className="flex items-center gap-3">
                          <span className="text-xs font-mono text-copper-300">#{idx + 1}</span>
                          <span className="text-sm text-foreground">{item.title}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => void moveItem(selected, idx, -1)}
                            className="rounded p-1 text-copper-300 hover:bg-muted disabled:opacity-30"
                            aria-label="Move up"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === selected.items.length - 1}
                            onClick={() => void moveItem(selected, idx, 1)}
                            className="rounded p-1 text-copper-300 hover:bg-muted disabled:opacity-30"
                            aria-label="Move down"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleRemoveVideo(selected.id, item.videoId)}
                            className="rounded p-1 text-muted-foreground hover:text-red-400"
                            aria-label="Remove from collection"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
