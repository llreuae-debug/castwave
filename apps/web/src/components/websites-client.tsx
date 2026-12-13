'use client';

import { useState } from 'react';
import { ExternalLink, Globe, Loader2, Plus, Save, Trash2 } from 'lucide-react';
import {
  createWebsiteAction,
  deleteWebsiteAction,
  updateWebsiteAction,
  type WebsiteDTO,
} from '@/server/actions/websites';
import { UpgradeModal } from './upgrade-modal';

export function WebsitesClient({
  initialWebsites,
  players,
  websitesEnabled,
  appUrl,
}: {
  initialWebsites: WebsiteDTO[];
  players: Array<{ id: string; name: string }>;
  websitesEnabled: boolean;
  appUrl: string;
}) {
  const [sites, setSites] = useState<WebsiteDTO[]>(initialWebsites);
  const [selectedId, setSelectedId] = useState<string>(initialWebsites[0]?.id ?? '');
  const [newSubdomain, setNewSubdomain] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [upgradeOpen, setUpgradeOpen] = useState(false);

  const selected = sites.find((s) => s.id === selectedId) ?? null;
  const [title, setTitle] = useState(selected?.title ?? '');
  const [customDomain, setCustomDomain] = useState(selected?.customDomain ?? '');
  const [playerId, setPlayerId] = useState(selected?.playerId ?? '');
  const [accentColor, setAccentColor] = useState(selected?.branding.accentColor ?? '#4f46e5');
  const [tagline, setTagline] = useState(selected?.branding.tagline ?? '');

  const selectSite = (w: WebsiteDTO) => {
    setSelectedId(w.id);
    setTitle(w.title);
    setCustomDomain(w.customDomain ?? '');
    setPlayerId(w.playerId ?? '');
    setAccentColor(w.branding.accentColor ?? '#4f46e5');
    setTagline(w.branding.tagline ?? '');
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!websitesEnabled) {
      setUpgradeOpen(true);
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const res = await createWebsiteAction({
        subdomain: newSubdomain,
        title: newTitle || newSubdomain,
      });
      if (!res.ok) {
        if (res.code === 'FEATURE_LOCKED') {
          setUpgradeOpen(true);
          return;
        }
        setError(res.error ?? 'Failed to create website');
        return;
      }
      if (res.data) {
        setSites((prev) => [res.data!, ...prev]);
        selectSite(res.data);
        setNewSubdomain('');
        setNewTitle('');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSave = async () => {
    if (!selected) return;
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const res = await updateWebsiteAction({
        id: selected.id,
        title,
        customDomain: customDomain || null,
        playerId: playerId || null,
        accentColor,
        tagline,
      });
      if (!res.ok) {
        setError(res.error ?? 'Failed to save website');
        return;
      }
      setSites((prev) =>
        prev.map((w) =>
          w.id === selected.id
            ? {
                ...w,
                title,
                customDomain: customDomain || null,
                playerId: playerId || null,
                branding: { accentColor, tagline },
              }
            : w
        )
      );
      setNotice('Website settings saved.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Custom Websites</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Publish a branded public streaming page on a custom subdomain or domain.
          </p>
        </div>

        <form onSubmit={handleCreate} className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={newSubdomain}
            onChange={(e) => setNewSubdomain(e.target.value)}
            placeholder="my-channel"
            aria-label="Subdomain"
            className="w-36 rounded-lg border border-border bg-card px-3 py-2 font-mono text-sm"
          />
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Website Title"
            aria-label="Website title"
            className="w-40 rounded-lg border border-border bg-card px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            <span>New Website</span>
          </button>
        </form>
      </div>

      {error && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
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

      {sites.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center">
          <Globe className="mx-auto h-10 w-10 text-primary" />
          <h2 className="mt-4 text-lg font-semibold">No custom websites yet</h2>
          <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
            Create a hosted streaming hub with your brand colors and embedded player.
          </p>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-2">
            {sites.map((w) => (
              <button
                key={w.id}
                type="button"
                onClick={() => selectSite(w)}
                className={`flex w-full items-center justify-between rounded-xl border p-3.5 text-left ${
                  selected?.id === w.id ? 'border-primary bg-primary/5' : 'border-border bg-card'
                }`}
              >
                <div className="min-w-0">
                  <p className="truncate font-medium">{w.title}</p>
                  <p className="font-mono text-xs text-muted-foreground">/w/{w.subdomain}</p>
                </div>
                <Globe className="h-4 w-4 shrink-0 text-muted-foreground" />
              </button>
            ))}
          </div>

          {selected && (
            <div className="space-y-4 rounded-2xl border border-border bg-card p-6 lg:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-semibold">{selected.title}</h2>
                  <p className="font-mono text-xs text-muted-foreground">
                    {appUrl}/w/{selected.subdomain}
                  </p>
                </div>
                <div className="flex gap-2">
                  <a
                    href={`/w/${selected.subdomain}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted"
                  >
                    <span>Open Site</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await deleteWebsiteAction(selected.id);
                      if (res.ok) {
                        const rest = sites.filter((x) => x.id !== selected.id);
                        setSites(rest);
                        if (rest[0]) selectSite(rest[0]);
                        else setSelectedId('');
                      }
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs text-destructive hover:bg-muted"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium">Page Title</label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium">Custom Domain (CNAME)</label>
                  <input
                    type="text"
                    value={customDomain}
                    onChange={(e) => setCustomDomain(e.target.value)}
                    placeholder="live.yourdomain.com"
                    className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium">Linked Stream Player</label>
                  <select
                    value={playerId}
                    onChange={(e) => setPlayerId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  >
                    <option value="">None</option>
                    {players.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium">Brand Accent Color</label>
                  <input
                    type="color"
                    value={accentColor}
                    onChange={(e) => setAccentColor(e.target.value)}
                    className="mt-1 h-10 w-full cursor-pointer rounded-lg border border-border bg-background p-1"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium">Tagline</label>
                <input
                  type="text"
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleSave}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
                >
                  <Save className="h-4 w-4" />
                  <span>Save Website</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <UpgradeModal
        open={upgradeOpen}
        onClose={() => setUpgradeOpen(false)}
        title="Custom Websites"
        message="Custom Websites require the Basic plan or higher."
        requiredPlan="basic"
      />
    </div>
  );
}
