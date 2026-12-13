'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Check,
  Code2,
  Copy,
  ExternalLink,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import { GlassTabs } from '@/components/ui/glass-tabs';
import { HostedVideoPlayer } from '@/components/hosted-video-player';
import {
  updateHostedVideoAction,
  type HostedVideoDTO,
} from '@/server/actions/videos';

export function VideoEditorClient({ video }: { video: HostedVideoDTO }) {
  const [tab, setTab] = useState<'details' | 'ctas' | 'embed' | 'analytics'>('details');
  const [title, setTitle] = useState(video.title);
  const [description, setDescription] = useState(video.description ?? '');
  const [visibility, setVisibility] = useState(video.visibility);
  const [publishAt, setPublishAt] = useState(
    video.publishAt ? video.publishAt.slice(0, 16) : ''
  );
  const [newPassword, setNewPassword] = useState('');
  const [clearPassword, setClearPassword] = useState(false);
  const [emailGate, setEmailGate] = useState(video.emailGate);
  const [ctas, setCtas] = useState(video.cta ?? []);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState<'iframe' | 'script' | null>(null);

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://castwave-ten.vercel.app';
  const iframeSnippet = `<iframe src="${origin}/embed/v/${video.id}" width="100%" style="aspect-ratio:16/9;border:0;border-radius:12px" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>`;
  const scriptSnippet = `<div data-castwave-video="${video.id}"></div><script async src="${origin}/embed/v/${video.id}"></script>`;

  const handleSave = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    try {
      await updateHostedVideoAction({
        id: video.id,
        title,
        description: description || null,
        visibility,
        publishAt: publishAt ? new Date(publishAt).toISOString() : null,
        password: newPassword || null,
        clearPassword,
        emailGate,
        cta: ctas,
      });
      setNewPassword('');
      setClearPassword(false);
      setSavedMsg('Saved changes');
      setTimeout(() => setSavedMsg(null), 2500);
    } finally {
      setSaving(false);
    }
  };

  const addCta = () => {
    setCtas((prev) => [
      ...prev,
      { label: 'Learn More', url: 'https://castwave-ten.vercel.app', show_at_seconds: 5 },
    ]);
  };

  const copySnippet = (kind: 'iframe' | 'script', text: string) => {
    void navigator.clipboard.writeText(text);
    setCopied(kind);
    setTimeout(() => setCopied(null), 2000);
  };

  const avgWatch = video.views > 0 ? Math.round(video.watchSeconds / video.views) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href="/videos"
            className="emerald-pill inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Videos</span>
          </Link>
          <h1 className="heading-display text-xl sm:text-2xl">{title}</h1>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href={`/embed/v/${video.id}`}
            target="_blank"
            className="emerald-pill inline-flex items-center gap-1.5 px-3.5 py-2 text-xs"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>Open Player</span>
          </Link>
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving}
            className="metal copper-pill inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold disabled:opacity-60"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{saving ? 'Saving…' : savedMsg ?? 'Save Changes'}</span>
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <HostedVideoPlayer videoId={video.id} />
          <div className="emerald-tile flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs text-muted-foreground">
            <span>HLS Manifest: <code className="text-copper-200">/v/{video.id}/manifest</code></span>
            <span>Source: {video.mediaName ?? 'No media attached'}</span>
          </div>
        </div>

        <div className="space-y-4 lg:col-span-5">
          <GlassTabs
            value={tab}
            onChange={(val) => setTab(val as typeof tab)}
            options={[
              { id: 'details', label: 'Details' },
              { id: 'ctas', label: 'CTAs' },
              { id: 'embed', label: 'Embed' },
              { id: 'analytics', label: 'Analytics' },
            ]}
          />

          {tab === 'details' && (
            <form onSubmit={handleSave} className="emerald-tile space-y-4 p-5">
              <div>
                <label className="mb-1 block text-xs uppercase tracking-wider text-copper-300">
                  Title
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-xl border border-border bg-bg-deep px-3.5 py-2 text-sm text-foreground"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs uppercase tracking-wider text-copper-300">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-xl border border-border bg-bg-deep px-3.5 py-2 text-sm text-foreground"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs uppercase tracking-wider text-copper-300">
                    Visibility
                  </label>
                  <select
                    value={visibility}
                    onChange={(e) =>
                      setVisibility(e.target.value as 'public' | 'unlisted' | 'private')
                    }
                    className="w-full rounded-xl border border-border bg-bg-deep px-3 py-2 text-sm text-foreground"
                  >
                    <option value="public">Public</option>
                    <option value="unlisted">Unlisted</option>
                    <option value="private">Private</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs uppercase tracking-wider text-copper-300">
                    Schedule Publish
                  </label>
                  <input
                    type="datetime-local"
                    value={publishAt}
                    onChange={(e) => setPublishAt(e.target.value)}
                    className="w-full rounded-xl border border-border bg-bg-deep px-3 py-2 text-sm text-foreground"
                  />
                </div>
              </div>

              <div className="space-y-2 rounded-xl border border-border bg-bg-deep/60 p-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-foreground">Password Protection</span>
                  {video.hasPassword && !clearPassword && (
                    <button
                      type="button"
                      onClick={() => setClearPassword(true)}
                      className="text-xs text-red-400 hover:underline"
                    >
                      Remove password
                    </button>
                  )}
                </div>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder={
                    video.hasPassword && !clearPassword
                      ? 'Password active — enter new password to change'
                      : 'Set a password (min 4 chars)'
                  }
                  className="w-full rounded-xl border border-border bg-card px-3 py-2 text-xs text-foreground"
                />
              </div>

              <label className="flex items-center gap-2.5 rounded-xl border border-border bg-bg-deep/60 p-3.5 text-xs text-foreground">
                <input
                  type="checkbox"
                  checked={emailGate}
                  onChange={(e) => setEmailGate(e.target.checked)}
                />
                <span>Email Gate — require viewers to enter their email before watching</span>
              </label>
            </form>
          )}

          {tab === 'ctas' && (
            <div className="emerald-tile space-y-4 p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-medium text-foreground">On-Screen Timed CTAs</h2>
                <button
                  type="button"
                  onClick={addCta}
                  className="emerald-pill inline-flex items-center gap-1 px-3 py-1 text-xs"
                >
                  <Plus className="h-3.5 w-3.5" /> Add CTA
                </button>
              </div>
              {ctas.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No timed calls to action yet. Add one to show a clickable copper pill over the player at a specific timestamp.
                </p>
              ) : (
                <div className="space-y-3">
                  {ctas.map((cta, idx) => (
                    <div
                      key={idx}
                      className="space-y-2 rounded-xl border border-border bg-bg-deep/60 p-3"
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={cta.label}
                          onChange={(e) =>
                            setCtas((prev) =>
                              prev.map((c, i) => (i === idx ? { ...c, label: e.target.value } : c))
                            )
                          }
                          placeholder="Button label"
                          className="flex-1 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs text-foreground"
                        />
                        <input
                          type="number"
                          min={0}
                          value={cta.show_at_seconds}
                          onChange={(e) =>
                            setCtas((prev) =>
                              prev.map((c, i) =>
                                i === idx
                                  ? { ...c, show_at_seconds: Number(e.target.value) || 0 }
                                  : c
                              )
                            )
                          }
                          className="w-20 rounded-lg border border-border bg-card px-2 py-1.5 text-xs text-foreground"
                          title="Show at seconds"
                        />
                        <button
                          type="button"
                          onClick={() => setCtas((prev) => prev.filter((_, i) => i !== idx))}
                          className="p-1 text-muted-foreground hover:text-red-400"
                          aria-label="Remove CTA"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <input
                        type="url"
                        value={cta.url}
                        onChange={(e) =>
                          setCtas((prev) =>
                            prev.map((c, i) => (i === idx ? { ...c, url: e.target.value } : c))
                          )
                        }
                        placeholder="https://..."
                        className="w-full rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs text-foreground"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'embed' && (
            <div className="emerald-tile space-y-4 p-5">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-copper-200">
                    <Code2 className="h-3.5 w-3.5" /> One-line iframe Embed
                  </span>
                  <button
                    type="button"
                    onClick={() => copySnippet('iframe', iframeSnippet)}
                    className="emerald-pill inline-flex items-center gap-1 px-2.5 py-1 text-[11px]"
                  >
                    {copied === 'iframe' ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-400" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" /> Copy
                      </>
                    )}
                  </button>
                </div>
                <pre className="overflow-x-auto rounded-xl border border-border bg-bg-deep p-3 text-[11px] text-copper-100">
                  {iframeSnippet}
                </pre>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-copper-200">Script Embed</span>
                  <button
                    type="button"
                    onClick={() => copySnippet('script', scriptSnippet)}
                    className="emerald-pill inline-flex items-center gap-1 px-2.5 py-1 text-[11px]"
                  >
                    {copied === 'script' ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-400" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" /> Copy
                      </>
                    )}
                  </button>
                </div>
                <pre className="overflow-x-auto rounded-xl border border-border bg-bg-deep p-3 text-[11px] text-copper-100">
                  {scriptSnippet}
                </pre>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Ad-free player with zero related videos from other creators.
              </p>
            </div>
          )}

          {tab === 'analytics' && (
            <div className="emerald-tile grid grid-cols-3 gap-3 p-5">
              <div className="rounded-xl border border-border bg-bg-deep/70 p-3.5">
                <p className="text-[10px] uppercase tracking-wider text-copper-300">Unique Views</p>
                <p className="mt-1 text-2xl font-light text-foreground">{video.views}</p>
              </div>
              <div className="rounded-xl border border-border bg-bg-deep/70 p-3.5">
                <p className="text-[10px] uppercase tracking-wider text-copper-300">Watch Time</p>
                <p className="mt-1 text-2xl font-light text-foreground">
                  {Math.round(video.watchSeconds / 60)}m
                </p>
              </div>
              <div className="rounded-xl border border-border bg-bg-deep/70 p-3.5">
                <p className="text-[10px] uppercase tracking-wider text-copper-300">Avg. Watch</p>
                <p className="mt-1 text-2xl font-light text-foreground">{avgWatch}s</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
