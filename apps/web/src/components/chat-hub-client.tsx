'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { MessageSquare, Pin, RefreshCw, Search, Send, Trash2 } from 'lucide-react';
import {
  hideChatMessageAction,
  listWorkspaceChatAction,
  sendInternalChatReplyAction,
  togglePinChatMessageAction,
  type ChatStreamOptionDTO,
  type UnifiedChatMessageDTO,
} from '@/server/actions/chat';

export function ChatHubClient({
  initialMessages,
  streams,
}: {
  initialMessages: UnifiedChatMessageDTO[];
  streams: ChatStreamOptionDTO[];
}) {
  const [messages, setMessages] = useState(initialMessages);
  const [platformFilter, setPlatformFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [replyStreamId, setReplyStreamId] = useState(streams[0]?.id ?? '');
  const [replyBody, setReplyBody] = useState('');
  const [sending, setSending] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return messages.filter((m) => {
      if (platformFilter !== 'all' && m.platform !== platformFilter) return false;
      if (
        q &&
        !m.body.toLowerCase().includes(q) &&
        !m.authorName.toLowerCase().includes(q) &&
        !m.streamTitle.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [messages, platformFilter, search]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const next = await listWorkspaceChatAction();
      setMessages(next.messages);
    } finally {
      setRefreshing(false);
    }
  };

  const handlePin = async (m: UnifiedChatMessageDTO) => {
    const nextPin = !m.shownOnScreenAt;
    const res = await togglePinChatMessageAction(m.id, nextPin);
    if (res.ok) {
      setMessages((prev) =>
        prev.map((x) =>
          x.id === m.id
            ? { ...x, shownOnScreenAt: nextPin ? new Date().toISOString() : null }
            : x
        )
      );
    }
  };

  const handleDelete = async (id: string) => {
    const res = await hideChatMessageAction(id);
    if (res.ok) {
      setMessages((prev) => prev.filter((x) => x.id !== id));
    }
  };

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyStreamId || !replyBody.trim()) return;
    setSending(true);
    try {
      const res = await sendInternalChatReplyAction({
        streamId: replyStreamId,
        body: replyBody.trim(),
      });
      if (res.ok && res.message) {
        setMessages((prev) => [res.message!, ...prev]);
        setReplyBody('');
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="heading-display text-2xl sm:text-3xl">Unified Live Chat</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Aggregate audience messages across watch pages and connected live broadcasts, pin comments, and moderate in one view.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleRefresh()}
          disabled={refreshing}
          className="emerald-pill inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Filters */}
      <div className="emerald-tile flex flex-wrap items-center gap-3 p-4">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-copper-300" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search messages, viewers, or streams…"
            className="w-full rounded-xl border border-border bg-bg-deep py-2 pr-3 pl-9 text-xs text-foreground"
          />
        </div>
        <select
          value={platformFilter}
          onChange={(e) => setPlatformFilter(e.target.value)}
          aria-label="Filter by platform"
          className="rounded-xl border border-border bg-bg-deep px-3 py-2 text-xs text-foreground"
        >
          <option value="all">All Platforms</option>
          <option value="internal">Watch Page</option>
          <option value="youtube">YouTube</option>
          <option value="facebook">Facebook</option>
          <option value="twitch">Twitch</option>
        </select>
      </div>

      {/* Reply Box (Watch Page / Internal) */}
      {streams.length > 0 && (
        <form onSubmit={handleReply} className="emerald-tile flex flex-wrap items-center gap-3 p-4">
          <select
            value={replyStreamId}
            onChange={(e) => setReplyStreamId(e.target.value)}
            aria-label="Select stream to reply in"
            className="rounded-xl border border-border bg-bg-deep px-3 py-2 text-xs text-foreground"
          >
            {streams.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title} ({s.status})
              </option>
            ))}
          </select>
          <input
            type="text"
            required
            value={replyBody}
            onChange={(e) => setReplyBody(e.target.value)}
            placeholder="Post a host reply to watch-page chat…"
            className="min-w-[200px] flex-1 rounded-xl border border-border bg-bg-deep px-3.5 py-2 text-xs text-foreground"
          />
          <button
            type="submit"
            disabled={sending}
            className="metal copper-pill inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold"
          >
            <Send className="h-3.5 w-3.5" />
            <span>{sending ? 'Sending…' : 'Send Reply'}</span>
          </button>
          <p className="w-full text-[11px] text-muted-foreground">
            Watch-page replies post directly; external YouTube/Facebook/Twitch replies sync during active live studio broadcasts where permitted by the platform API.
          </p>
        </form>
      )}

      {/* Messages Feed */}
      {filtered.length === 0 ? (
        <div className="emerald-tile flex flex-col items-center justify-center gap-2 p-12 text-center">
          <MessageSquare className="h-10 w-10 text-copper-300" strokeWidth={1.4} />
          <p className="heading-display text-base">No chat messages yet</p>
          <p className="max-w-md text-xs text-muted-foreground">
            Messages from your live broadcasts and public{' '}
            <Link href="/watch-pages" className="text-copper-300 underline">
              Watch Pages
            </Link>{' '}
            appear here in real time.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((m) => (
            <div
              key={m.id}
              className={`emerald-tile flex items-start justify-between gap-4 p-4 ${
                m.shownOnScreenAt ? 'ring-1 ring-copper-300' : ''
              }`}
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="emerald-pill px-2 py-0.5 text-[10px] uppercase tracking-wider">
                    {m.platform === 'internal' ? 'Watch Page' : m.platform}
                  </span>
                  <span className="font-semibold text-copper-100">{m.authorName}</span>
                  <span className="text-muted-foreground">· {m.streamTitle}</span>
                  <span className="text-[11px] text-muted-foreground">
                    {new Date(m.sentAt).toLocaleTimeString()}
                  </span>
                </div>
                <p className="text-sm text-foreground">{m.body}</p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => void handlePin(m)}
                  title={m.shownOnScreenAt ? 'Unpin' : 'Pin / Highlight'}
                  className={`rounded-lg p-1.5 transition ${
                    m.shownOnScreenAt
                      ? 'bg-copper-500/20 text-copper-200'
                      : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                  }`}
                >
                  <Pin className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => void handleDelete(m.id)}
                  title="Hide / Delete message"
                  className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-red-400"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
