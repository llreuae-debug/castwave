'use client';

import { useState } from 'react';
import { Play } from 'lucide-react';
import { HostedVideoPlayer } from './hosted-video-player';

interface EmbedItem {
  videoId: string;
  title: string;
  description: string | null;
}

export function CollectionEmbedClient({
  name,
  layout,
  items,
}: {
  name: string;
  layout: string;
  items: EmbedItem[];
}) {
  const [activeId, setActiveId] = useState<string | null>(items[0]?.videoId ?? null);

  if (items.length === 0) {
    return (
      <div className="flex min-h-[320px] items-center justify-center rounded-2xl border border-border bg-bg-deep p-8 text-center">
        <p className="text-sm text-muted-foreground">This collection has no videos yet.</p>
      </div>
    );
  }

  if (layout === 'grid') {
    return (
      <div className="space-y-4">
        <h1 className="heading-display text-lg">{name}</h1>
        {activeId && <HostedVideoPlayer videoId={activeId} />}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <button
              key={item.videoId}
              type="button"
              onClick={() => setActiveId(item.videoId)}
              className={`emerald-tile flex items-center gap-3 p-3.5 text-left transition ${
                activeId === item.videoId ? 'ring-1 ring-copper-300' : ''
              }`}
            >
              <Play className="h-4 w-4 shrink-0 text-copper-300" />
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-foreground">{item.title}</p>
                {item.description && (
                  <p className="truncate text-xs text-muted-foreground">{item.description}</p>
                )}
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (layout === 'catalog') {
    return (
      <div className="space-y-5">
        <h1 className="heading-display text-lg">{name}</h1>
        {activeId && <HostedVideoPlayer videoId={activeId} />}
        <div className="flex gap-3 overflow-x-auto pb-2">
          {items.map((item, idx) => (
            <button
              key={item.videoId}
              type="button"
              onClick={() => setActiveId(item.videoId)}
              className={`emerald-tile w-56 shrink-0 p-4 text-left transition ${
                activeId === item.videoId ? 'ring-1 ring-copper-300' : ''
              }`}
            >
              <span className="text-[10px] uppercase tracking-wider text-copper-300">
                Episode {idx + 1}
              </span>
              <p className="mt-1 line-clamp-2 text-sm font-medium text-foreground">{item.title}</p>
            </button>
          ))}
        </div>
      </div>
    );
  }

  // playlist & gallery layouts
  return (
    <div className="space-y-4">
      <h1 className="heading-display text-lg">{name}</h1>
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="lg:col-span-8">
          {activeId && <HostedVideoPlayer videoId={activeId} />}
        </div>
        <div className="space-y-2 lg:col-span-4">
          {items.map((item, idx) => (
            <button
              key={item.videoId}
              type="button"
              onClick={() => setActiveId(item.videoId)}
              className={`emerald-tile flex w-full items-center gap-3 p-3 text-left transition ${
                activeId === item.videoId ? 'ring-1 ring-copper-300' : 'opacity-80 hover:opacity-100'
              }`}
            >
              <span className="text-xs font-mono text-copper-300">{idx + 1}</span>
              <span className="truncate text-sm text-foreground">{item.title}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
