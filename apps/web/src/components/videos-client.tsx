'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Clapperboard,
  Code2,
  Eye,
  Globe,
  Lock,
  Mail,
  Plus,
  Trash2,
  Check,
  X,
} from 'lucide-react';
import {
  deleteHostedVideoAction,
  publishVideoAction,
  type HostedVideoDTO,
} from '@/server/actions/videos';

interface PublishableMedia {
  media: Array<{ id: string; name: string; status: string; durationSeconds: number | null }>;
  streams: Array<{ id: string; title: string; status: string }>;
}

export function VideosClient({
  initialVideos,
  publishable,
}: {
  initialVideos: HostedVideoDTO[];
  publishable: PublishableMedia;
}) {
  const router = useRouter();
  const [videos, setVideos] = useState(initialVideos);
  const [modalOpen, setModalOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [mediaId, setMediaId] = useState(publishable.media[0]?.id ?? '');
  const [visibility, setVisibility] = useState<'public' | 'unlisted' | 'private'>('public');
  const [password, setPassword] = useState('');
  const [emailGate, setEmailGate] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const created = await publishVideoAction({
        title,
        description: description || null,
        mediaId: mediaId || null,
        visibility,
        password: password || null,
        emailGate,
      });
      setModalOpen(false);
      router.push(`/videos/${created.id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to publish video');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    await deleteHostedVideoAction(id);
    setVideos((prev) => prev.filter((v) => v.id !== id));
  };

  const copyEmbed = (id: string) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const snippet = `<iframe src="${origin}/embed/v/${id}" width="100%" style="aspect-ratio:16/9;border:0;border-radius:12px" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>`;
    void navigator.clipboard.writeText(snippet);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="heading-display text-2xl sm:text-3xl">Hosted Videos</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Publish uploads and stream replays as ad-free hosted videos with HLS playback, embeds, passwords, and email gates.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="metal copper-pill inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold"
        >
          <Plus className="h-4 w-4" />
          <span>Publish from My Content</span>
        </button>
      </div>

      {videos.length === 0 ? (
        <div className="emerald-tile flex flex-col items-center justify-center gap-3 p-12 text-center">
          <Clapperboard className="h-10 w-10 text-copper-300" strokeWidth={1.4} />
          <h2 className="heading-display text-lg">No hosted videos yet</h2>
          <p className="max-w-md text-sm text-muted-foreground">
            Turn any uploaded recording in My Content into an ad-free hosted video with one-line embeds, password protection, or an email gate.
          </p>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="metal copper-pill mt-2 px-5 py-2 text-xs font-semibold"
          >
            Publish First Video
          </button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {videos.map((v) => (
            <div key={v.id} className="emerald-tile flex flex-col justify-between p-5">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <Link
                    href={`/videos/${v.id}`}
                    className="font-medium text-foreground hover:text-copper-200 line-clamp-2"
                  >
                    {v.title}
                  </Link>
                  <span className="emerald-pill shrink-0 px-2.5 py-0.5 text-[10px] uppercase tracking-wider">
                    {v.visibility}
                  </span>
                </div>

                {v.description && (
                  <p className="text-xs text-muted-foreground line-clamp-2">{v.description}</p>
                )}

                <div className="flex flex-wrap items-center gap-2 text-[11px] text-copper-300">
                  <span className="inline-flex items-center gap-1">
                    <Eye className="h-3.5 w-3.5" />
                    {v.views} views
                  </span>
                  {v.hasPassword && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5">
                      <Lock className="h-3 w-3" /> Password
                    </span>
                  )}
                  {v.emailGate && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5">
                      <Mail className="h-3 w-3" /> Email Gate
                    </span>
                  )}
                  {!v.hasPassword && !v.emailGate && v.visibility === 'public' && (
                    <span className="inline-flex items-center gap-1">
                      <Globe className="h-3 w-3" /> Open
                    </span>
                  )}
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between gap-2 border-t border-border pt-3">
                <div className="flex items-center gap-2">
                  <Link
                    href={`/videos/${v.id}`}
                    className="emerald-pill px-3 py-1.5 text-xs font-medium hover:text-copper-100"
                  >
                    Edit
                  </Link>
                  <button
                    type="button"
                    onClick={() => copyEmbed(v.id)}
                    className="emerald-pill inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium hover:text-copper-100"
                  >
                    {copiedId === v.id ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" /> Copied
                      </>
                    ) : (
                      <>
                        <Code2 className="h-3.5 w-3.5" /> Embed
                      </>
                    )}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => handleDelete(v.id)}
                  aria-label={`Delete ${v.title}`}
                  className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-red-400"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
          <div className="cream-card relative w-full max-w-lg p-6 text-ink">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="absolute right-4 top-4 rounded-full p-1 text-ink-muted hover:bg-black/5"
              aria-label="Close modal"
            >
              <X className="h-5 w-5" />
            </button>
            <h2 className="font-display text-xl uppercase tracking-[0.08em]">
              Publish Hosted Video
            </h2>
            <p className="mt-1 text-xs text-ink-muted">
              Select a video from My Content or create a hosted video entry.
            </p>

            <form onSubmit={handlePublish} className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Title
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Keynote Replay — Q4 Launch"
                  className="w-full rounded-xl border border-black/15 bg-white px-3.5 py-2 text-sm text-ink outline-none focus:border-copper-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Source Video (My Content)
                </label>
                <select
                  value={mediaId}
                  onChange={(e) => setMediaId(e.target.value)}
                  className="w-full rounded-xl border border-black/15 bg-white px-3.5 py-2 text-sm text-ink outline-none focus:border-copper-500"
                >
                  <option value="">No media attached yet</option>
                  {publishable.media.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.status})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional summary shown below the player"
                  className="w-full rounded-xl border border-black/15 bg-white px-3.5 py-2 text-sm text-ink outline-none focus:border-copper-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
                    Visibility
                  </label>
                  <select
                    value={visibility}
                    onChange={(e) =>
                      setVisibility(e.target.value as 'public' | 'unlisted' | 'private')
                    }
                    className="w-full rounded-xl border border-black/15 bg-white px-3 py-2 text-sm text-ink"
                  >
                    <option value="public">Public</option>
                    <option value="unlisted">Unlisted</option>
                    <option value="private">Private</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
                    Password (optional)
                  </label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min 4 chars"
                    className="w-full rounded-xl border border-black/15 bg-white px-3 py-2 text-sm text-ink"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-ink">
                <input
                  type="checkbox"
                  checked={emailGate}
                  onChange={(e) => setEmailGate(e.target.checked)}
                />
                <span>Require viewer email before playback (Email Gate)</span>
              </label>

              {error && <p className="text-xs text-red-600">{error}</p>}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-full border border-black/15 px-4 py-2 text-xs font-medium text-ink"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="metal copper-pill px-5 py-2 text-xs font-semibold disabled:opacity-60"
                >
                  {saving ? 'Publishing…' : 'Publish Video'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
