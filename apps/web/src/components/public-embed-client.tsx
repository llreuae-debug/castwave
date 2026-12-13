'use client';

import { useState } from 'react';
import { Lock, Radio } from 'lucide-react';
import { verifyPlayerPasswordAction } from '@/server/actions/players';
import { APP_NAME } from '@/config/brand';

export function PublicEmbedClient({
  embedToken,
  name,
  style,
  hasPassword,
  chatEnabled,
  liveHlsUrl,
  liveTitle,
}: {
  embedToken: string;
  name: string;
  style: 'dark' | 'light';
  hasPassword: boolean;
  chatEnabled: boolean;
  liveHlsUrl: string | null;
  liveTitle: string | null;
}) {
  const [unlocked, setUnlocked] = useState(!hasPassword);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = await verifyPlayerPasswordAction(embedToken, password);
    if (!res.ok) {
      setError('Incorrect password.');
      return;
    }
    setUnlocked(true);
  };

  const dark = style !== 'light';

  if (!unlocked) {
    return (
      <div
        className={`flex min-h-screen items-center justify-center p-4 ${
          dark ? 'bg-slate-950 text-white' : 'bg-slate-50 text-slate-900'
        }`}
      >
        <form
          onSubmit={handleUnlock}
          className={`w-full max-w-sm space-y-4 rounded-2xl border p-6 ${
            dark ? 'border-white/10 bg-slate-900' : 'border-slate-200 bg-white'
          }`}
        >
          <div className="flex items-center gap-2">
            <Lock className="h-5 w-5 text-indigo-500" />
            <h1 className="text-lg font-bold">{name}</h1>
          </div>
          <p className="text-xs opacity-75">Enter the viewer password to watch this stream.</p>
          {error && <p className="text-xs text-red-500">{error}</p>}
          <input
            type="password"
            required
            aria-label="Stream password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password"
            className="w-full rounded-lg border border-slate-500/30 bg-transparent px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="w-full rounded-lg bg-indigo-600 py-2 text-sm font-medium text-white hover:bg-indigo-500"
          >
            Unlock Stream
          </button>
        </form>
      </div>
    );
  }

  return (
    <div
      className={`flex min-h-screen flex-col ${
        dark ? 'bg-slate-950 text-white' : 'bg-slate-50 text-slate-900'
      }`}
    >
      <div className="flex flex-1 flex-col lg:flex-row">
        <div className="flex flex-1 flex-col items-center justify-center p-4">
          {liveHlsUrl ? (
            <div className="w-full max-w-4xl space-y-2">
              <div className="flex items-center gap-2">
                <span className="rounded bg-red-600 px-2 py-0.5 text-xs font-bold text-white">
                  LIVE
                </span>
                <span className="text-sm font-semibold">{liveTitle || name}</span>
              </div>
              <video
                src={liveHlsUrl}
                controls
                autoPlay
                playsInline
                className="aspect-video w-full rounded-xl bg-black"
              />
            </div>
          ) : (
            <div className="flex aspect-video w-full max-w-3xl flex-col items-center justify-center rounded-2xl border border-white/10 bg-black/60 p-8 text-center text-white">
              <Radio className="h-10 w-10 text-indigo-400" />
              <h1 className="mt-3 text-xl font-bold">{name}</h1>
              <p className="mt-1 text-sm text-slate-400">
                This stream is currently offline. Check back soon!
              </p>
              <span className="mt-4 text-[11px] text-slate-500">Powered by {APP_NAME}</span>
            </div>
          )}
        </div>

        {chatEnabled && (
          <aside className="w-full border-t border-white/10 p-4 lg:w-80 lg:border-l lg:border-t-0">
            <h2 className="text-sm font-semibold">Live Chat</h2>
            <p className="mt-2 text-xs opacity-60">
              Viewer messages appear here when the broadcast is live.
            </p>
          </aside>
        )}
      </div>
    </div>
  );
}
