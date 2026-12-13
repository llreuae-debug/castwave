'use client';

import { useState } from 'react';
import { Film, KeyRound, Radio, Video } from 'lucide-react';
import { GlassTabs } from './ui/glass-tabs';

export function GlassTabsDemo() {
  const [source, setSource] = useState<'studio' | 'encoder' | 'prerecorded' | 'live24'>('studio');

  return (
    <div className="green-tile flex flex-col items-center gap-4 p-4 sm:p-8">
      <div className="max-w-full overflow-x-auto pb-1">
        <GlassTabs
          value={source}
          onChange={setSource}
          options={[
            { id: 'studio', label: 'Studio', icon: <Video className="h-3.5 w-3.5" strokeWidth={1.5} /> },
            { id: 'encoder', label: 'Encoder', icon: <KeyRound className="h-3.5 w-3.5" strokeWidth={1.5} /> },
            { id: 'prerecorded', label: 'Pre-recorded', icon: <Film className="h-3.5 w-3.5" strokeWidth={1.5} /> },
            { id: 'live24', label: '24/7 Loop', badge: 'PRO', icon: <Radio className="h-3.5 w-3.5" strokeWidth={1.5} /> },
          ]}
        />
      </div>
      <p className="text-xs text-muted-foreground">
        Click or use arrow keys — the liquid glass lens squeezes, slides, lands, and wobbles with orbiting rainbow glints.
      </p>
    </div>
  );
}
