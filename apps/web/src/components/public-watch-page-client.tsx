'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Clock,
  ExternalLink,
  Heart,
  MessageSquare,
  Radio,
  Send,
  ShoppingBag,
  Users,
} from 'lucide-react';
import { CastwaveLogo } from './castwave-logo';
import { GlassTabs } from './ui/glass-tabs';
import { HostedVideoPlayer } from './hosted-video-player';
import { CollectionEmbedClient } from './collection-embed-client';
import { postWatchPageChatAction, type WatchPageBranding } from '@/server/actions/watch-pages';

interface PublicWatchData {
  page: {
    id: string;
    workspaceId: string;
    slug: string;
    title: string;
    offlineMode: 'countdown' | 'video' | 'collection' | 'image';
    branding: WatchPageBranding;
  };
  liveStream: {
    id: string;
    title: string;
    mediaId: string | null;
    startedAt: string | null;
  } | null;
  nextStream: {
    id: string;
    title: string;
    scheduledAt: string | null;
  } | null;
  offlineVideo: {
    id: string;
    title: string;
    description: string | null;
    visibility: string;
    hasPassword: boolean;
    emailGate: boolean;
  } | null;
  offlineCollection: {
    id: string;
    name: string;
    layout: string;
    items: Array<{
      videoId: string;
      title: string;
      description: string | null;
    }>;
  } | null;
  messages: Array<{
    id: string;
    authorName: string;
    body: string;
    createdAt: string;
  }>;
  polls: Array<{
    id: string;
    question: string;
    options: string[];
  }>;
  donationLinks: Array<{
    id: string;
    provider: string;
    label: string;
    url: string;
  }>;
}

function CountdownDisplay({ targetIso, title }: { targetIso: string | null; title?: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const targetMs = targetIso ? new Date(targetIso).getTime() : null;
  const diffSec = targetMs ? Math.max(0, Math.floor((targetMs - now) / 1000)) : null;

  const days = diffSec !== null ? Math.floor(diffSec / 86400) : 0;
  const hours = diffSec !== null ? Math.floor((diffSec % 86400) / 3600) : 0;
  const mins = diffSec !== null ? Math.floor((diffSec % 3600) / 60) : 0;
  const secs = diffSec !== null ? diffSec % 60 : 0;

  return (
    <div className="flex aspect-video w-full flex-col items-center justify-center rounded-2xl border border-border bg-bg-deep/90 p-6 text-center">
      <span className="emerald-pill mb-4 inline-flex items-center gap-2 px-3.5 py-1 text-xs">
        <Clock className="h-3.5 w-3.5 text-copper-300" />
        <span>Upcoming Broadcast</span>
      </span>
      <h2 className="heading-display text-2xl sm:text-3xl">
        {title || 'Next Broadcast Starting Soon'}
      </h2>
      {diffSec !== null ? (
        <div
          className="mt-6 grid grid-cols-4 gap-3 sm:gap-5"
          aria-label="Broadcast countdown"
        >
          {[
            ['Days', days],
            ['Hours', hours],
            ['Mins', mins],
            ['Secs', secs],
          ].map(([label, val]) => (
            <div
              key={label as string}
              className="emerald-tile min-w-[68px] px-3 py-3 sm:min-w-[84px]"
            >
              <p className="text-2xl font-light tabular-nums text-copper-100 sm:text-3xl">
                {String(val).padStart(2, '0')}
              </p>
              <p className="mt-0.5 text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                {label}
              </p>
            </div>
          ))}
        </div>
      ) : (
        <p className="mt-3 max-w-md text-sm text-muted-foreground">
          This channel is currently offline. Check back soon for the next live stream.
        </p>
      )}
    </div>
  );
}

export function PublicWatchPageClient({ data }: { data: PublicWatchData }) {
  const { page, liveStream, nextStream, offlineVideo, offlineCollection } = data;
  const branding = page.branding;

  const availableTabs = useMemo(() => {
    const list: Array<{ id: string; label: string }> = [];
    if (branding.showChat ?? true) list.push({ id: 'chat', label: 'Chat' });
    if (branding.showPolls ?? true) list.push({ id: 'polls', label: 'Polls' });
    if (branding.showDonate ?? true) list.push({ id: 'donate', label: 'Donate' });
    if (branding.showShop ?? false) list.push({ id: 'shop', label: 'Shop' });
    return list;
  }, [branding]);

  const [tab, setTab] = useState(availableTabs[0]?.id ?? 'chat');
  const [messages, setMessages] = useState(data.messages);
  const [authorName, setAuthorName] = useState('');
  const [chatBody, setChatBody] = useState('');
  const [sending, setSending] = useState(false);
  const sessionKeyRef = useRef(
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `w_${Math.random().toString(36).slice(2)}`
  );

  // Send live stream heartbeat every 15s when stream is live
  useEffect(() => {
    if (!liveStream) return;
    const beat = (seconds: number) => {
      void fetch('/api/view-events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId: page.workspaceId,
          streamId: liveStream.id,
          sessionKey: sessionKeyRef.current,
          secondsWatched: seconds,
        }),
      }).catch(() => {});
    };
    beat(0);
    const id = setInterval(() => beat(15), 15_000);
    return () => clearInterval(id);
  }, [liveStream, page.workspaceId]);

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authorName.trim() || !chatBody.trim()) return;
    setSending(true);
    try {
      const res = await postWatchPageChatAction({
        slug: page.slug,
        authorName: authorName.trim(),
        body: chatBody.trim(),
      });
      if (res.ok) {
        setMessages((prev) => [...prev, res.message]);
        setChatBody('');
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="min-h-screen bg-bg-deep text-foreground">
      <header className="border-b border-border bg-bg-deep/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-4">
            <Link href="/landing">
              <CastwaveLogo size={30} />
            </Link>
            <span className="hidden h-5 w-px bg-border sm:inline-block" />
            <div className="hidden sm:block">
              <h1 className="text-sm font-medium text-foreground">{page.title}</h1>
              {branding.tagline && (
                <p className="text-xs text-muted-foreground">{branding.tagline}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {liveStream ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-red-600/90 px-3 py-1 text-xs font-semibold text-white">
                <span className="h-2 w-2 animate-pulse rounded-full bg-white" />
                LIVE
              </span>
            ) : (
              <span className="emerald-pill inline-flex items-center gap-1.5 px-3 py-1 text-xs">
                <Radio className="h-3.5 w-3.5 text-copper-300" />
                Offline
              </span>
            )}
            <span className="emerald-pill hidden items-center gap-1.5 px-3 py-1 text-xs sm:inline-flex">
              <Users className="h-3.5 w-3.5 text-copper-300" />
              <span>{liveStream ? '1 watching' : 'Standby'}</span>
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-7xl gap-6 px-4 py-6 sm:px-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          {liveStream ? (
            <div className="relative overflow-hidden rounded-2xl border border-border bg-black">
              <div className="flex aspect-video w-full flex-col items-center justify-center gap-3 bg-gradient-to-br from-bg-deep via-bg to-black p-6 text-center">
                <span className="inline-flex items-center gap-2 rounded-full bg-red-600 px-3 py-1 text-xs font-semibold text-white">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-white" />
                  LIVE NOW
                </span>
                <h2 className="heading-display text-2xl sm:text-3xl">{liveStream.title}</h2>
                <p className="max-w-md text-xs text-muted-foreground">
                  Streaming via Castwave private URL player — ad-free, zero related videos.
                </p>
              </div>
            </div>
          ) : page.offlineMode === 'video' && offlineVideo ? (
            <HostedVideoPlayer videoId={offlineVideo.id} />
          ) : page.offlineMode === 'collection' && offlineCollection ? (
            <div className="emerald-tile p-4">
              <CollectionEmbedClient
                name={offlineCollection.name}
                layout={offlineCollection.layout}
                items={offlineCollection.items}
              />
            </div>
          ) : page.offlineMode === 'image' && branding.offlineImageUrl ? (
            <div className="overflow-hidden rounded-2xl border border-border bg-bg-deep">
              <img
                src={branding.offlineImageUrl}
                alt={page.title}
                className="aspect-video w-full object-cover"
              />
            </div>
          ) : (
            <CountdownDisplay
              targetIso={nextStream?.scheduledAt ?? null}
              title={nextStream?.title ?? page.title}
            />
          )}

          <div className="emerald-tile p-5">
            <h2 className="heading-display text-lg">
              {liveStream?.title ?? offlineVideo?.title ?? page.title}
            </h2>
            {branding.tagline && (
              <p className="mt-1 text-sm text-muted-foreground">{branding.tagline}</p>
            )}
          </div>
        </div>

        {availableTabs.length > 0 && (
          <aside className="space-y-4 lg:col-span-4">
            <GlassTabs
              value={tab}
              onChange={setTab}
              fullWidth
              options={availableTabs}
            />

            {tab === 'chat' && (
              <div className="emerald-tile flex h-[480px] flex-col p-4">
                <div className="flex items-center gap-2 border-b border-border pb-3 text-xs font-medium text-copper-200">
                  <MessageSquare className="h-4 w-4" />
                  <span>Watch Page Chat</span>
                </div>
                <div className="flex-1 space-y-2.5 overflow-y-auto py-3">
                  {messages.length === 0 ? (
                    <p className="text-center text-xs text-muted-foreground">
                      No messages yet. Say hello!
                    </p>
                  ) : (
                    messages.map((m) => (
                      <div key={m.id} className="rounded-xl bg-bg-deep/70 px-3 py-2 text-xs">
                        <span className="font-semibold text-copper-200">{m.authorName}: </span>
                        <span className="text-foreground/90">{m.body}</span>
                      </div>
                    ))
                  )}
                </div>
                <form onSubmit={handleSendChat} className="space-y-2 border-t border-border pt-3">
                  <input
                    type="text"
                    required
                    value={authorName}
                    onChange={(e) => setAuthorName(e.target.value)}
                    placeholder="Your display name"
                    className="w-full rounded-xl border border-border bg-bg-deep px-3 py-1.5 text-xs text-foreground"
                  />
                  <div className="flex gap-2">
                    <input
                      type="text"
                      required
                      value={chatBody}
                      onChange={(e) => setChatBody(e.target.value)}
                      placeholder="Write a message…"
                      className="flex-1 rounded-xl border border-border bg-bg-deep px-3 py-1.5 text-xs text-foreground"
                    />
                    <button
                      type="submit"
                      disabled={sending}
                      aria-label="Send message"
                      className="metal copper-pill px-3 py-1.5 text-xs"
                    >
                      <Send className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </form>
              </div>
            )}

            {tab === 'polls' && (
              <div className="emerald-tile space-y-3 p-4">
                {data.polls.length === 0 ? (
                  <p className="py-8 text-center text-xs text-muted-foreground">
                    No active polls right now.
                  </p>
                ) : (
                  data.polls.map((poll) => (
                    <div key={poll.id} className="space-y-2 rounded-xl bg-bg-deep/70 p-3.5">
                      <p className="text-sm font-medium text-foreground">{poll.question}</p>
                      <div className="space-y-1.5">
                        {poll.options.map((opt, idx) => (
                          <div
                            key={idx}
                            className="rounded-lg border border-border px-3 py-1.5 text-xs text-foreground"
                          >
                            {opt}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {tab === 'donate' && (
              <div className="emerald-tile space-y-3 p-4">
                <div className="flex items-center gap-2 text-xs font-medium text-copper-200">
                  <Heart className="h-4 w-4" />
                  <span>Support This Broadcast</span>
                </div>
                {data.donationLinks.length === 0 ? (
                  <p className="py-6 text-center text-xs text-muted-foreground">
                    No donation links configured yet.
                  </p>
                ) : (
                  data.donationLinks.map((link) => (
                    <a
                      key={link.id}
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="metal copper-pill flex items-center justify-between px-4 py-2.5 text-xs font-semibold"
                    >
                      <span>{link.label}</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  ))
                )}
              </div>
            )}

            {tab === 'shop' && (
              <div className="emerald-tile space-y-3 p-4 text-center">
                <ShoppingBag className="mx-auto h-6 w-6 text-copper-300" />
                <p className="text-xs text-muted-foreground">
                  Featured products appear here during shoppable broadcasts.
                </p>
              </div>
            )}
          </aside>
        )}
      </main>
    </div>
  );
}
