'use client';

import { useEffect, useRef, useState } from 'react';
import { Film, Loader2, Trash2, Upload } from 'lucide-react';
import {
  deleteMediaAction,
  getMediaStatusAction,
  type MediaItemDTO,
} from '@/server/actions/media';
import { uploadVideoFile } from '@/lib/upload-client';
import { StatusBadge } from './status-badge';
import { UpgradeModal } from './upgrade-modal';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function formatDuration(sec: number | null): string {
  if (sec === null || Number.isNaN(sec)) return '—';
  const total = Math.round(sec);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function ContentClient({
  initialItems,
  initialUsedBytes,
  storageLimitBytes,
}: {
  initialItems: MediaItemDTO[];
  initialUsedBytes: number;
  storageLimitBytes: number;
}) {
  const [items, setItems] = useState<MediaItemDTO[]>(initialItems);
  const [usedBytes, setUsedBytes] = useState(initialUsedBytes);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [upgradeMessage, setUpgradeMessage] = useState('');
  const [requiredPlan, setRequiredPlan] = useState('basic');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Poll processing items until probe completes
  useEffect(() => {
    const processing = items.filter((i) => i.status === 'processing');
    if (processing.length === 0) return;

    const timer = setInterval(async () => {
      const updates = await Promise.all(processing.map((p) => getMediaStatusAction(p.id)));
      setItems((prev) =>
        prev.map((item) => {
          const found = updates.find((u) => u?.id === item.id);
          return found ?? item;
        })
      );
    }, 2000);

    return () => clearInterval(timer);
  }, [items]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploading(true);
    setProgress(0);

    try {
      const res = await uploadVideoFile(file, setProgress);
      if (!res.ok) {
        if (res.code === 'STORAGE_LIMIT') {
          setUpgradeMessage(res.error ?? 'Storage limit reached.');
          setRequiredPlan(res.requiredPlan ?? 'basic');
          setUpgradeOpen(true);
        } else {
          setError(res.error ?? 'Upload failed');
        }
        return;
      }
      if (res.item) {
        setItems((prev) => [res.item!, ...prev]);
        setUsedBytes((prev) => prev + res.item!.sizeBytes);
      }
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDelete = async (item: MediaItemDTO) => {
    setError(null);
    const res = await deleteMediaAction(item.id);
    if (!res.ok) {
      setError(res.error ?? 'Could not delete video');
      return;
    }
    setItems((prev) => prev.filter((i) => i.id !== item.id));
    setUsedBytes((prev) => Math.max(0, prev - item.sizeBytes));
  };

  const pct = Math.min(100, Math.round((usedBytes / storageLimitBytes) * 100));

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">My Content</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Upload videos for pre-recorded broadcasts.
          </p>
        </div>

        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept="video/*"
            onChange={handleFileChange}
            className="hidden"
            id="content-upload-input"
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-primary"
          >
            {uploading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Upload className="h-4 w-4" />
            )}
            <span>{uploading ? `Uploading ${progress}%` : 'Upload Video'}</span>
          </button>
        </div>
      </div>

      {/* Storage meter */}
      <div className="rounded-xl border border-border bg-card p-4">
        <div className="flex items-center justify-between text-xs font-medium">
          <span>Storage used</span>
          <span>
            {formatBytes(usedBytes)} / {formatBytes(storageLimitBytes)} ({pct}%)
          </span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
          <div className="h-full bg-primary transition-all" style={{ width: `${pct}%` }} />
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </div>
      )}

      {items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Film className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-lg font-semibold">Your library is empty</h2>
          <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
            Upload an MP4, MOV, or WebM video to schedule your first pre-recorded stream.
          </p>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
          >
            <Upload className="h-4 w-4" />
            <span>Upload Video</span>
          </button>
        </div>
      ) : (
        <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
          {items.map((item) => (
            <div
              key={item.id}
              className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2.5">
                  <span className="truncate font-medium">{item.filename}</span>
                  <StatusBadge status={item.status} />
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {formatBytes(item.sizeBytes)} · Duration: {formatDuration(item.durationSeconds)}
                  {item.width && item.height ? ` · ${item.width}×${item.height}` : ''}
                </p>
                {item.error && <p className="mt-1 text-xs text-destructive">{item.error}</p>}
              </div>
              <button
                type="button"
                onClick={() => handleDelete(item)}
                className="inline-flex items-center gap-1 self-start rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-destructive hover:bg-muted sm:self-auto"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete</span>
              </button>
            </div>
          ))}
        </div>
      )}

      <UpgradeModal
        open={upgradeOpen}
        onClose={() => setUpgradeOpen(false)}
        title="Storage limit reached"
        message={upgradeMessage}
        requiredPlan={requiredPlan}
      />
    </div>
  );
}
