'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ExternalLink, Lock, Mail, Play, Clock } from 'lucide-react';
import {
  submitEmailGateAction,
  unlockVideoPasswordAction,
} from '@/server/actions/watch-pages';

interface ManifestSuccess {
  id: string;
  workspaceId: string;
  title: string;
  description: string | null;
  playUrl: string | null;
  cta: Array<{ label: string; url: string; show_at_seconds: number }>;
}

interface ManifestBlocked {
  error: string;
  reason: 'scheduled' | 'private' | 'password_required' | 'email_required' | 'purchase_required';
  workspaceId: string;
  title: string;
}

export function HostedVideoPlayer({
  videoId,
  className = '',
  autoFocusGate = false,
}: {
  videoId: string;
  className?: string;
  autoFocusGate?: boolean;
}) {
  const [loading, setLoading] = useState(true);
  const [manifest, setManifest] = useState<ManifestSuccess | null>(null);
  const [blocked, setBlocked] = useState<ManifestBlocked | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [password, setPassword] = useState('');
  const [email, setEmail] = useState('');
  const [viewerName, setViewerName] = useState('');
  const [marketingOptIn, setMarketingOptIn] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [gateError, setGateError] = useState<string | null>(null);

  const [currentTime, setCurrentTime] = useState(0);
  const sessionKeyRef = useRef<string>('');
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    sessionKeyRef.current =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `s_${Math.random().toString(36).slice(2)}_${Date.now()}`;
  }, [videoId]);

  const loadManifest = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/v/${videoId}/manifest?format=json`, {
        cache: 'no-store',
        credentials: 'same-origin',
      });
      if (res.status === 403) {
        const data = (await res.json()) as ManifestBlocked;
        setManifest(null);
        setBlocked(data);
        return;
      }
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error || 'Could not load video');
        return;
      }
      const data = (await res.json()) as ManifestSuccess;
      setBlocked(null);
      setManifest(data);
    } catch {
      setError('Network error loading video');
    } finally {
      setLoading(false);
    }
  }, [videoId]);

  useEffect(() => {
    void loadManifest();
  }, [loadManifest]);

  // 15-second analytics heartbeat (privacy-safe random sessionKey, no IP stored)
  useEffect(() => {
    if (!manifest) return;
    const sendBeat = (seconds: number) => {
      void fetch('/api/view-events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId: manifest.workspaceId,
          videoId: manifest.id,
          sessionKey: sessionKeyRef.current,
          secondsWatched: seconds,
          referrerHost:
            typeof document !== 'undefined' && document.referrer
              ? (() => {
                  try {
                    return new URL(document.referrer).hostname;
                  } catch {
                    return null;
                  }
                })()
              : null,
        }),
      }).catch(() => {});
    };

    // Initial view event on load
    sendBeat(0);

    const timer = setInterval(() => {
      const el = videoRef.current;
      if (el && !el.paused && !el.ended) {
        sendBeat(15);
      }
    }, 15_000);

    return () => clearInterval(timer);
  }, [manifest]);

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setGateError(null);
    try {
      const res = await unlockVideoPasswordAction({ videoId, password });
      if (!res.ok) {
        setGateError(res.error);
      } else {
        setPassword('');
        await loadManifest();
      }
    } catch {
      setGateError('Could not verify password');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEmailGateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!blocked) return;
    setSubmitting(true);
    setGateError(null);
    try {
      await submitEmailGateAction({
        workspaceId: blocked.workspaceId,
        email,
        name: viewerName || undefined,
        marketingOptIn,
      });
      await loadManifest();
    } catch {
      setGateError('Please enter a valid email address');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div
        className={`flex aspect-video w-full items-center justify-center rounded-2xl border border-border bg-bg-deep/90 ${className}`}
      >
        <span className="text-xs uppercase tracking-[0.14em] text-copper-300">Loading player…</span>
      </div>
    );
  }

  if (error) {
    return (
      <div
        className={`flex aspect-video w-full items-center justify-center rounded-2xl border border-border bg-bg-deep/90 p-6 text-center ${className}`}
      >
        <p className="text-sm text-muted-foreground">{error}</p>
      </div>
    );
  }

  if (blocked) {
    return (
      <div
        className={`flex aspect-video w-full flex-col items-center justify-center rounded-2xl border border-border bg-bg-deep/95 p-6 text-center ${className}`}
      >
        {blocked.reason === 'password_required' && (
          <form onSubmit={handlePasswordSubmit} className="w-full max-w-sm space-y-3">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-border bg-surface">
              <Lock className="h-5 w-5 text-copper-300" />
            </div>
            <h3 className="heading-display text-base">Password Required</h3>
            <p className="text-xs text-muted-foreground">
              Enter the password to watch <strong className="text-foreground">{blocked.title}</strong>.
            </p>
            <input
              type="password"
              required
              autoFocus={autoFocusGate}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Video password"
              className="w-full rounded-xl border border-border bg-card px-3.5 py-2 text-sm text-foreground outline-none focus:border-copper-300"
            />
            {gateError && <p className="text-xs text-red-400">{gateError}</p>}
            <button
              type="submit"
              disabled={submitting}
              className="metal copper-pill w-full px-4 py-2 text-xs font-semibold disabled:opacity-60"
            >
              {submitting ? 'Unlocking…' : 'Unlock Video'}
            </button>
          </form>
        )}

        {blocked.reason === 'email_required' && (
          <form onSubmit={handleEmailGateSubmit} className="w-full max-w-sm space-y-3 text-left">
            <div className="text-center">
              <div className="mx-auto mb-2 flex h-11 w-11 items-center justify-center rounded-full border border-border bg-surface">
                <Mail className="h-5 w-5 text-copper-300" />
              </div>
              <h3 className="heading-display text-base">Enter Email to Watch</h3>
              <p className="mt-1 text-xs text-muted-foreground">{blocked.title}</p>
            </div>
            <input
              type="email"
              required
              autoFocus={autoFocusGate}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-xl border border-border bg-card px-3.5 py-2 text-sm text-foreground outline-none focus:border-copper-300"
            />
            <input
              type="text"
              value={viewerName}
              onChange={(e) => setViewerName(e.target.value)}
              placeholder="Your name (optional)"
              className="w-full rounded-xl border border-border bg-card px-3.5 py-2 text-sm text-foreground outline-none focus:border-copper-300"
            />
            <label className="flex items-start gap-2 text-xs text-muted-foreground">
              <input
                type="checkbox"
                checked={marketingOptIn}
                onChange={(e) => setMarketingOptIn(e.target.checked)}
                className="mt-0.5 rounded border-border"
              />
              <span>Send me updates about upcoming broadcasts and new releases.</span>
            </label>
            {gateError && <p className="text-xs text-red-400">{gateError}</p>}
            <button
              type="submit"
              disabled={submitting}
              className="metal copper-pill w-full px-4 py-2 text-xs font-semibold disabled:opacity-60"
            >
              {submitting ? 'Continuing…' : 'Watch Now'}
            </button>
          </form>
        )}

        {blocked.reason === 'private' && (
          <div className="space-y-2">
            <Lock className="mx-auto h-7 w-7 text-copper-300" />
            <h3 className="heading-display text-base">Private Video</h3>
            <p className="text-xs text-muted-foreground">
              This video is private and can only be viewed by workspace members.
            </p>
          </div>
        )}

        {blocked.reason === 'scheduled' && (
          <div className="space-y-2">
            <Clock className="mx-auto h-7 w-7 text-copper-300" />
            <h3 className="heading-display text-base">Scheduled Release</h3>
            <p className="text-xs text-muted-foreground">
              This video will be available at its scheduled publish time.
            </p>
          </div>
        )}

        {blocked.reason === 'purchase_required' && (
          <div className="space-y-2">
            <Lock className="mx-auto h-7 w-7 text-copper-300" />
            <h3 className="heading-display text-base">Ticket or Pass Required</h3>
            <p className="text-xs text-muted-foreground">
              Purchase access on this watch page to unlock playback.
            </p>
          </div>
        )}
      </div>
    );
  }

  if (!manifest) return null;

  const activeCtas = manifest.cta.filter((c) => currentTime >= c.show_at_seconds);

  return (
    <div className={`relative overflow-hidden rounded-2xl border border-border bg-black ${className}`}>
      {manifest.playUrl ? (
        <video
          ref={videoRef}
          src={manifest.playUrl}
          controls
          playsInline
          preload="metadata"
          onTimeUpdate={(e) => setCurrentTime(Math.floor(e.currentTarget.currentTime))}
          className="aspect-video w-full bg-black object-contain"
        />
      ) : (
        <div className="flex aspect-video w-full flex-col items-center justify-center gap-2 bg-bg-deep p-6 text-center">
          <Play className="h-8 w-8 text-copper-300" />
          <p className="text-sm font-medium text-foreground">{manifest.title}</p>
          <p className="text-xs text-muted-foreground">
            Attach a media file from My Content to stream HLS/MP4 playback here.
          </p>
        </div>
      )}

      {activeCtas.length > 0 && (
        <div className="pointer-events-none absolute right-4 bottom-14 flex flex-col gap-2">
          {activeCtas.slice(-2).map((cta, idx) => (
            <a
              key={`${cta.url}-${idx}`}
              href={cta.url}
              target="_blank"
              rel="noopener noreferrer"
              className="metal copper-pill pointer-events-auto inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold shadow-lg"
            >
              <span>{cta.label}</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
