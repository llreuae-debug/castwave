'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Check, Film, Loader2, Lock, Radio, Upload } from 'lucide-react';
import { getMediaStatusAction, type MediaItemDTO } from '@/server/actions/media';
import type { DestinationDTO } from '@/server/actions/destinations';
import { createAndSchedulePrerecordedStreamAction } from '@/server/actions/streams';
import { uploadVideoFile } from '@/lib/upload-client';
import { StatusBadge } from './status-badge';
import { UpgradeModal } from './upgrade-modal';
import { GlassTabs } from './ui/glass-tabs';

const STEPS = ['Video', 'Destinations', 'Details', 'Schedule'] as const;

export function PrerecordedWizard({
  initialMedia,
  destinations,
  maxDestinations,
  maxHeight,
  prerecordedMaxSeconds,
  planName,
}: {
  initialMedia: MediaItemDTO[];
  destinations: DestinationDTO[];
  maxDestinations: number;
  maxHeight: number;
  prerecordedMaxSeconds: number;
  planName: string;
}) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [mediaList, setMediaList] = useState<MediaItemDTO[]>(initialMedia);
  const [sourceTab, setSourceTab] = useState<'device' | 'library'>(
    initialMedia.length > 0 ? 'library' : 'device'
  );
  const [selectedMediaId, setSelectedMediaId] = useState<string>(initialMedia[0]?.id ?? '');
  const [selectedDestIds, setSelectedDestIds] = useState<string[]>(
    destinations.slice(0, maxDestinations).map((d) => d.id)
  );
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [quality, setQuality] = useState<720 | 1080>(720);
  const [privacy, setPrivacy] = useState<'public' | 'unlisted' | 'private'>('unlisted');
  const [deleteVodAfter, setDeleteVodAfter] = useState(false);
  const [scheduleMode, setScheduleMode] = useState<'now' | 'later'>('now');
  const [dateStr, setDateStr] = useState(() => new Date().toISOString().slice(0, 10));
  const [timeStr, setTimeStr] = useState(() => {
    const d = new Date(Date.now() + 5 * 60_000);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  });
  const [timezone, setTimezone] = useState('UTC');

  const [uploading, setUploading] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [upgradeMessage, setUpgradeMessage] = useState('');
  const [requiredPlan, setRequiredPlan] = useState('basic');
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz) setTimezone(tz);
  }, []);

  // Poll selected/processing media items
  useEffect(() => {
    const processing = mediaList.filter((m) => m.status === 'processing');
    if (processing.length === 0) return;

    const timer = setInterval(async () => {
      const updates = await Promise.all(processing.map((p) => getMediaStatusAction(p.id)));
      setMediaList((prev) =>
        prev.map((item) => updates.find((u) => u?.id === item.id) ?? item)
      );
    }, 1500);
    return () => clearInterval(timer);
  }, [mediaList]);

  const selectedMedia = mediaList.find((m) => m.id === selectedMediaId) ?? null;

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploading(true);
    setUploadPct(0);

    try {
      const res = await uploadVideoFile(file, setUploadPct);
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
        setMediaList((prev) => [res.item!, ...prev]);
        setSelectedMediaId(res.item.id);
        if (!title) {
          setTitle(file.name.replace(/\.[^.]+$/, '').slice(0, 100));
        }
        setSourceTab('library');
      }
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const toggleDestination = (id: string) => {
    setError(null);
    setSelectedDestIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= maxDestinations) {
        setUpgradeMessage(
          `Your ${planName} plan allows up to ${maxDestinations} destinations per stream.`
        );
        setRequiredPlan('basic');
        setUpgradeOpen(true);
        return prev;
      }
      return [...prev, id];
    });
  };

  const goNext = () => {
    setError(null);
    if (step === 0) {
      if (!selectedMedia) {
        setError('Please upload or select a video first.');
        return;
      }
      if (
        selectedMedia.durationSeconds !== null &&
        selectedMedia.durationSeconds > prerecordedMaxSeconds
      ) {
        const mins = Math.round(prerecordedMaxSeconds / 60);
        setUpgradeMessage(
          `Your ${planName} plan supports pre-recorded videos up to ${mins} minutes. Upgrade to stream longer videos.`
        );
        setRequiredPlan('basic');
        setUpgradeOpen(true);
        return;
      }
      if (!title) {
        setTitle(selectedMedia.filename.replace(/\.[^.]+$/, '').slice(0, 100));
      }
    }
    if (step === 1 && selectedDestIds.length === 0) {
      setError('Select at least one destination.');
      return;
    }
    if (step === 2 && !title.trim()) {
      setError('Please enter a stream title.');
      return;
    }
    setStep((s) => Math.min(3, s + 1));
  };

  const handleSchedule = async () => {
    setError(null);
    setSubmitting(true);
    try {
      let scheduledAtIso: string | undefined;
      if (scheduleMode === 'later') {
        const dt = new Date(`${dateStr}T${timeStr}:00`);
        if (Number.isNaN(dt.getTime())) {
          setError('Invalid date or time.');
          return;
        }
        scheduledAtIso = dt.toISOString();
      }

      const res = await createAndSchedulePrerecordedStreamAction({
        title,
        description,
        mediaId: selectedMediaId,
        destinationIds: selectedDestIds,
        scheduleMode,
        scheduledAt: scheduledAtIso,
        timezone,
        quality,
        privacy,
        deleteVodAfter,
      });

      if (!res.ok) {
        if (res.code) {
          setUpgradeMessage(res.error ?? 'Plan limit reached.');
          setRequiredPlan(res.requiredPlan ?? 'basic');
          setUpgradeOpen(true);
          return;
        }
        setError(res.error ?? 'Failed to schedule broadcast');
        return;
      }

      router.push('/streams');
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Schedule Pre-recorded Stream</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Upload a video, pick destinations, and go live automatically.
        </p>
      </div>

      {/* Stepper */}
      <ol className="grid grid-cols-4 gap-2">
        {STEPS.map((label, idx) => {
          const done = idx < step;
          const active = idx === step;
          return (
            <li
              key={label}
              className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium sm:text-sm ${
                active
                  ? 'border-primary bg-primary/10 text-primary'
                  : done
                    ? 'border-emerald-500/40 bg-emerald-500/5 text-emerald-700 dark:text-emerald-300'
                    : 'border-border bg-card text-muted-foreground'
              }`}
            >
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-current text-[11px]">
                {done ? <Check className="h-3 w-3" /> : idx + 1}
              </span>
              <span className="truncate">{label}</span>
            </li>
          );
        })}
      </ol>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </div>
      )}

      <div className="rounded-2xl border border-border bg-card p-6">
        {/* Step 1: S10 Video */}
        {step === 0 && (
          <div className="space-y-4">
            <div>
              <GlassTabs
                value={sourceTab}
                onChange={setSourceTab}
                options={[
                  { id: 'device', label: 'Upload from Device' },
                  { id: 'library', label: `My Library (${mediaList.length})` },
                ]}
              />
            </div>

            {sourceTab === 'device' ? (
              <div className="rounded-xl border border-dashed border-border p-8 text-center">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="video/*"
                  onChange={handleUpload}
                  className="hidden"
                  id="wizard-video-upload"
                />
                <Upload className="mx-auto h-8 w-8 text-muted-foreground" />
                <p className="mt-3 text-sm font-medium">
                  Select a video file (MP4, MOV, WebM)
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Max duration on {planName}: {Math.round(prerecordedMaxSeconds / 60)} minutes.
                </p>
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-4 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-60"
                >
                  {uploading && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>{uploading ? `Uploading ${uploadPct}%` : 'Choose Video'}</span>
                </button>
              </div>
            ) : mediaList.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border p-8 text-center">
                <Film className="mx-auto h-8 w-8 text-muted-foreground" />
                <p className="mt-2 text-sm text-muted-foreground">
                  No videos in your library yet. Switch to Upload from Device.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {mediaList.map((m) => (
                  <label
                    key={m.id}
                    className={`flex cursor-pointer items-center justify-between rounded-xl border p-3 transition ${
                      selectedMediaId === m.id
                        ? 'border-primary bg-primary/5'
                        : 'border-border hover:bg-muted/50'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <input
                        type="radio"
                        name="mediaId"
                        value={m.id}
                        checked={selectedMediaId === m.id}
                        onChange={() => setSelectedMediaId(m.id)}
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{m.filename}</p>
                        <p className="text-xs text-muted-foreground">
                          {m.durationSeconds !== null
                            ? `${Math.round(m.durationSeconds)}s`
                            : 'Probing duration...'}
                        </p>
                      </div>
                    </div>
                    <StatusBadge status={m.status} />
                  </label>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Step 2: S11 Destinations */}
        {step === 1 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium">Select destinations</p>
              <span className="text-xs text-muted-foreground">
                {selectedDestIds.length} of {maxDestinations} selected
              </span>
            </div>

            {destinations.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border p-8 text-center">
                <Radio className="mx-auto h-8 w-8 text-muted-foreground" />
                <p className="mt-2 text-sm text-muted-foreground">
                  You have no connected destinations yet.
                </p>
                <Link
                  href="/destinations"
                  className="mt-4 inline-flex items-center rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
                >
                  Add Custom RTMP
                </Link>
              </div>
            ) : (
              <div className="space-y-2">
                {destinations.map((d) => {
                  const checked = selectedDestIds.includes(d.id);
                  return (
                    <label
                      key={d.id}
                      className={`flex cursor-pointer items-center justify-between rounded-xl border p-3 ${
                        checked ? 'border-primary bg-primary/5' : 'border-border hover:bg-muted/50'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleDestination(d.id)}
                        />
                        <div>
                          <p className="text-sm font-medium">{d.displayName}</p>
                          <p className="font-mono text-xs text-muted-foreground">{d.rtmpUrl}</p>
                        </div>
                      </div>
                      <StatusBadge status={d.status} />
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Step 3: S12 Details */}
        {step === 2 && (
          <div className="space-y-4">
            <div>
              <label htmlFor="stream-title" className="block text-sm font-medium">
                Stream Title
              </label>
              <input
                id="stream-title"
                type="text"
                required
                maxLength={100}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Weekly Product Walkthrough"
                className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-primary"
              />
            </div>

            <div>
              <label htmlFor="stream-desc" className="block text-sm font-medium">
                Description
              </label>
              <textarea
                id="stream-desc"
                rows={3}
                maxLength={5000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional broadcast description..."
                className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-primary"
              />
            </div>

            <div>
              <span className="block text-sm font-medium">Output Resolution</span>
              <div className="mt-2 flex gap-3">
                <button
                  type="button"
                  onClick={() => setQuality(720)}
                  className={`rounded-lg border px-4 py-2 text-sm font-medium ${
                    quality === 720 ? 'border-primary bg-primary/10 text-primary' : 'border-border'
                  }`}
                >
                  720p HD
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (maxHeight < 1080) {
                      setUpgradeMessage('1080p Full HD streaming requires the Standard plan or higher.');
                      setRequiredPlan('standard');
                      setUpgradeOpen(true);
                      return;
                    }
                    setQuality(1080);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-4 py-2 text-sm font-medium ${
                    quality === 1080 ? 'border-primary bg-primary/10 text-primary' : 'border-border'
                  }`}
                >
                  <span>1080p Full HD</span>
                  {maxHeight < 1080 && <Lock className="h-3.5 w-3.5 text-muted-foreground" />}
                </button>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="stream-privacy" className="block text-sm font-medium">
                  Broadcast Privacy (YouTube / Facebook)
                </label>
                <select
                  id="stream-privacy"
                  value={privacy}
                  onChange={(e) =>
                    setPrivacy(e.target.value as 'public' | 'unlisted' | 'private')
                  }
                  className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                >
                  <option value="public">Public</option>
                  <option value="unlisted">Unlisted</option>
                  <option value="private">Private</option>
                </select>
              </div>

              <div className="flex items-end pb-1.5">
                <label className="inline-flex cursor-pointer items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={deleteVodAfter}
                    onChange={(e) => setDeleteVodAfter(e.target.checked)}
                  />
                  <span>Delete VOD on platform after broadcast ends</span>
                </label>
              </div>
            </div>
          </div>
        )}

        {/* Step 4: S13 Schedule */}
        {step === 3 && (
          <div className="space-y-4">
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setScheduleMode('now')}
                className={`rounded-lg border px-4 py-2 text-sm font-medium ${
                  scheduleMode === 'now'
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-border'
                }`}
              >
                Go Live Now
              </button>
              <button
                type="button"
                onClick={() => setScheduleMode('later')}
                className={`rounded-lg border px-4 py-2 text-sm font-medium ${
                  scheduleMode === 'later'
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-border'
                }`}
              >
                Schedule for Later
              </button>
            </div>

            {scheduleMode === 'later' && (
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="sched-date" className="block text-sm font-medium">
                    Date
                  </label>
                  <input
                    id="sched-date"
                    type="date"
                    value={dateStr}
                    onChange={(e) => setDateStr(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="sched-time" className="block text-sm font-medium">
                    Time
                  </label>
                  <input
                    id="sched-time"
                    type="time"
                    value={timeStr}
                    onChange={(e) => setTimeStr(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="sched-tz" className="block text-sm font-medium">
                    Timezone
                  </label>
                  <input
                    id="sched-tz"
                    type="text"
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  />
                </div>
              </div>
            )}

            <div className="rounded-xl bg-muted/50 p-4 text-sm">
              <p className="font-medium">{title}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Video: {selectedMedia?.filename} · {selectedDestIds.length} destination(s) · {quality}p
              </p>
            </div>
          </div>
        )}

        {/* Wizard footer */}
        <div className="mt-6 flex items-center justify-between border-t border-border pt-4">
          <button
            type="button"
            disabled={step === 0}
            onClick={() => {
              setError(null);
              setStep((s) => Math.max(0, s - 1));
            }}
            className="rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-muted disabled:opacity-40"
          >
            Back
          </button>

          {step < 3 ? (
            <button
              type="button"
              onClick={goNext}
              className="rounded-lg bg-primary px-5 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
            >
              Continue
            </button>
          ) : (
            <button
              type="button"
              disabled={submitting}
              onClick={handleSchedule}
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Schedule Broadcast</span>
            </button>
          )}
        </div>
      </div>

      <UpgradeModal
        open={upgradeOpen}
        onClose={() => setUpgradeOpen(false)}
        message={upgradeMessage}
        requiredPlan={requiredPlan}
      />
    </div>
  );
}
