'use client';

import { useState } from 'react';
import { Check, Copy } from 'lucide-react';

export function CopyInstantLinkButton({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex items-center gap-1.5 rounded-full border border-ink/25 bg-white/30 px-3.5 py-2 text-xs font-semibold text-ink transition hover:bg-white/45"
    >
      {copied ? (
        <Check className="h-3.5 w-3.5 text-emerald-900" strokeWidth={1.75} />
      ) : (
        <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
      )}
      <span>{copied ? 'Copied' : 'Copy'}</span>
    </button>
  );
}
