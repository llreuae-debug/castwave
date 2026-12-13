'use client';

import { useState } from 'react';
import { Check, Copy, ExternalLink, Loader2, PlaySquare, Plus, RefreshCw, Save, Trash2 } from 'lucide-react';
import {
  createPlayerAction,
  deletePlayerAction,
  regeneratePlayerEmbedAction,
  updatePlayerAction,
  type PlayerDTO,
} from '@/server/actions/players';
import { UpgradeModal } from './upgrade-modal';

export function PlayersClient({
  initialPlayers,
  playersEnabled,
  appUrl,
}: {
  initialPlayers: PlayerDTO[];
  playersEnabled: boolean;
  appUrl: string;
}) {
  const [players, setPlayers] = useState<PlayerDTO[]>(initialPlayers);
  const [selectedId, setSelectedId] = useState<string>(initialPlayers[0]?.id ?? '');
  const [newName, setNewName] = useState('');
  const [creating, setCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [upgradeOpen, setUpgradeOpen] = useState(false);

  const selected = players.find((p) => p.id === selectedId) ?? null;

  const [editName, setEditName] = useState(selected?.name ?? '');
  const [style, setStyle] = useState<'dark' | 'light'>(selected?.options.style ?? 'dark');
  const [chatEnabled, setChatEnabled] = useState(selected?.chatEnabled ?? false);
  const [chatPosition, setChatPosition] = useState<'left' | 'right' | 'bottom'>(
    selected?.chatPosition ?? 'right'
  );
  const [password, setPassword] = useState('');
  const [domainsText, setDomainsText] = useState((selected?.allowedDomains ?? []).join(', '));

  const selectPlayer = (p: PlayerDTO) => {
    setSelectedId(p.id);
    setEditName(p.name);
    setStyle(p.options.style ?? 'dark');
    setChatEnabled(p.chatEnabled);
    setChatPosition(p.chatPosition);
    setPassword('');
    setDomainsText(p.allowedDomains.join(', '));
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!playersEnabled) {
      setUpgradeOpen(true);
      return;
    }
    setError(null);
    setCreating(true);
    try {
      const res = await createPlayerAction(newName || 'Website Player');
      if (!res.ok) {
        if (res.code === 'FEATURE_LOCKED') {
          setUpgradeOpen(true);
          return;
        }
        setError(res.error ?? 'Failed to create player');
        return;
      }
      if (res.data) {
        setPlayers((prev) => [res.data!, ...prev]);
        selectPlayer(res.data);
        setNewName('');
      }
    } finally {
      setCreating(false);
    }
  };

  const handleSave = async () => {
    if (!selected) return;
    setError(null);
    setNotice(null);
    setSaving(true);
    try {
      const domains = domainsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await updatePlayerAction({
        id: selected.id,
        name: editName,
        style,
        chatEnabled,
        chatPosition,
        password: password || undefined,
        allowedDomains: domains,
      });
      if (!res.ok) {
        setError(res.error ?? 'Failed to save player');
        return;
      }
      setPlayers((prev) =>
        prev.map((p) =>
          p.id === selected.id
            ? {
                ...p,
                name: editName,
                options: { ...p.options, style },
                chatEnabled,
                chatPosition,
                hasPassword: password ? true : p.hasPassword,
                allowedDomains: domains,
              }
            : p
        )
      );
      setPassword('');
      setNotice('Player settings saved.');
    } finally {
      setSaving(false);
    }
  };

  const embedUrl = selected ? `${appUrl}/embed/${selected.embedToken}` : '';
  const embedCode = selected
    ? `<iframe src="${embedUrl}" width="100%" height="540" frameborder="0" allowfullscreen></iframe>`
    : '';

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Stream Players</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Create embeddable HLS players with optional chat, password gate, and domain restrictions.
          </p>
        </div>

        <form onSubmit={handleCreate} className="flex items-center gap-2">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="New player name"
            className="rounded-lg border border-border bg-card px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={creating}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
          >
            {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            <span>New Player</span>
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

      {players.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center">
          <PlaySquare className="mx-auto h-10 w-10 text-primary" />
          <h2 className="mt-4 text-lg font-semibold">No stream players yet</h2>
          <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
            Create a player to embed your live broadcasts directly on your own website.
          </p>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Player list (S27) */}
          <div className="space-y-2">
            {players.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => selectPlayer(p)}
                className={`flex w-full items-center justify-between rounded-xl border p-3.5 text-left transition ${
                  selected?.id === p.id
                    ? 'border-primary bg-primary/5'
                    : 'border-border bg-card hover:bg-muted/40'
                }`}
              >
                <div className="min-w-0">
                  <p className="truncate font-medium">{p.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {p.options.style ?? 'dark'} · {p.hasPassword ? 'Password locked' : 'Public'}
                  </p>
                </div>
                <PlaySquare className="h-4 w-4 shrink-0 text-muted-foreground" />
              </button>
            ))}
          </div>

          {/* Player editor (S28) */}
          {selected && (
            <div className="space-y-5 rounded-2xl border border-border bg-card p-6 lg:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-semibold">{selected.name}</h2>
                <div className="flex items-center gap-2">
                  <a
                    href={embedUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted"
                  >
                    <span>Preview Embed</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await deletePlayerAction(selected.id);
                      if (res.ok) {
                        const rest = players.filter((x) => x.id !== selected.id);
                        setPlayers(rest);
                        if (rest[0]) selectPlayer(rest[0]);
                        else setSelectedId('');
                      }
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-destructive hover:bg-muted"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="player-name" className="block text-xs font-medium">
                    Player Name
                  </label>
                  <input
                    id="player-name"
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="player-style" className="block text-xs font-medium">
                    Player Theme
                  </label>
                  <select
                    id="player-style"
                    value={style}
                    onChange={(e) => setStyle(e.target.value as 'dark' | 'light')}
                    className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  >
                    <option value="dark">Dark</option>
                    <option value="light">Light</option>
                  </select>
                </div>

                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={chatEnabled}
                    onChange={(e) => setChatEnabled(e.target.checked)}
                  />
                  <span>Enable Viewer Chat</span>
                </label>

                <div>
                  <label htmlFor="chat-pos" className="block text-xs font-medium">
                    Chat Position
                  </label>
                  <select
                    id="chat-pos"
                    value={chatPosition}
                    onChange={(e) => setChatPosition(e.target.value as 'left' | 'right' | 'bottom')}
                    className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  >
                    <option value="right">Right</option>
                    <option value="left">Left</option>
                    <option value="bottom">Bottom</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="player-pass" className="block text-xs font-medium">
                    Viewer Password {selected.hasPassword ? '(set — enter new to replace)' : '(optional)'}
                  </label>
                  <input
                    id="player-pass"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Leave blank to keep unchanged"
                    className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="player-domains" className="block text-xs font-medium">
                    Allowed Domains (comma-separated, optional)
                  </label>
                  <input
                    id="player-domains"
                    type="text"
                    value={domainsText}
                    onChange={(e) => setDomainsText(e.target.value)}
                    placeholder="example.com, app.example.com"
                    className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {/* Embed Code */}
              <div className="space-y-2 rounded-xl border border-border bg-muted/40 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold">Embed Code</span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await regeneratePlayerEmbedAction(selected.id);
                        if (res.ok && res.data) {
                          setPlayers((prev) =>
                            prev.map((p) =>
                              p.id === selected.id ? { ...p, embedToken: res.data!.embedToken } : p
                            )
                          );
                        }
                      }}
                      className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                    >
                      <RefreshCw className="h-3 w-3" />
                      <span>Regenerate</span>
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await navigator.clipboard.writeText(embedCode);
                        setCopied(true);
                        setTimeout(() => setCopied(false), 1500);
                      }}
                      className="inline-flex items-center gap-1 text-xs font-medium text-primary"
                    >
                      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>{copied ? 'Copied' : 'Copy Embed Code'}</span>
                    </button>
                  </div>
                </div>
                <pre className="overflow-x-auto rounded-lg bg-background p-2.5 font-mono text-[11px]">
                  {embedCode}
                </pre>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSave}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
                >
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  <span>Save Player</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <UpgradeModal
        open={upgradeOpen}
        onClose={() => setUpgradeOpen(false)}
        title="Embeddable Stream Players"
        message="Stream Players require the Basic plan or higher."
        requiredPlan="basic"
      />
    </div>
  );
}
