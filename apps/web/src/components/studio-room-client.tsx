'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  LayoutGrid,
  Loader2,
  Lock,
  MessageSquare,
  Mic,
  MicOff,
  MonitorUp,
  Radio,
  RefreshCw,
  Sliders,
  Square,
  Users,
  Video,
  VideoOff,
  X,
} from 'lucide-react';
import { APP_NAME } from '@/config/brand';
import {
  regenerateInviteLinkAction,
  studioEndAction,
  studioGoLiveAction,
  updateStageAction,
  type StudioRoomDTO,
} from '@/server/actions/studio';
import {
  createProductAction,
  deleteProductAction,
  saveStudioScriptAction,
  type ProductDTO,
} from '@/server/actions/studio-pro';
import type { DestinationDTO } from '@/server/actions/destinations';
import { StatusBadge } from './status-badge';
import { UpgradeModal } from './upgrade-modal';

const LAYOUTS = ['solo', 'grid', 'sidebar', 'spotlight', 'pip'] as const;
const SHAPES = ['rect', 'rounded', 'circle'] as const;

export function StudioRoomClient({
  room,
  destinations,
  maxGuests,
  maxDestinations,
  maxHeight,
  planName,
  initialUserName,
  initialActiveStream,
  initialProducts = [],
  liveSalesEnabled = false,
  teleprompterEnabled = false,
  appUrl,
}: {
  room: StudioRoomDTO;
  destinations: DestinationDTO[];
  maxGuests: number;
  maxDestinations: number;
  maxHeight: number;
  planName: string;
  initialUserName: string;
  initialActiveStream: { id: string; title: string; status: string; autoRecord: boolean } | null;
  initialProducts?: ProductDTO[];
  liveSalesEnabled?: boolean;
  teleprompterEnabled?: boolean;
  appUrl: string;
}) {
  const [phase, setPhase] = useState<'lobby' | 'room' | 'ended'>('lobby');
  const [displayName, setDisplayName] = useState(initialUserName);
  const [title, setTitle] = useState(initialActiveStream?.title || 'Live Studio Broadcast');
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [sharingScreen, setSharingScreen] = useState(false);
  const [camNotice, setCamNotice] = useState<string | null>(null);

  const [layout, setLayout] = useState<(typeof LAYOUTS)[number]>(
    (room.layout as (typeof LAYOUTS)[number]) || 'grid'
  );
  const [frameShape, setFrameShape] = useState<(typeof SHAPES)[number]>(
    (room.frameShape as (typeof SHAPES)[number]) || 'rect'
  );
  const [orientation, setOrientation] = useState<'landscape' | 'portrait'>(
    room.orientation === 'portrait' ? 'portrait' : 'landscape'
  );
  const [bannerText, setBannerText] = useState(room.stage.activeBanner ?? '');
  const [tickerText, setTickerText] = useState(room.stage.activeTicker ?? '');
  const [inviteToken, setInviteToken] = useState(room.inviteToken);
  const [copiedInvite, setCopiedInvite] = useState(false);

  // S17 Broadcast To panel
  const [destModalOpen, setDestModalOpen] = useState(false);
  const [selectedDestIds, setSelectedDestIds] = useState<string[]>(
    destinations.slice(0, maxDestinations).map((d) => d.id)
  );
  const [quality, setQuality] = useState<720 | 1080>(720);
  const [autoRecord, setAutoRecord] = useState(true);
  const [recordingOnly, setRecordingOnly] = useState(destinations.length === 0);

  // Right rail tab
  const [railTab, setRailTab] = useState<'attendees' | 'overlays' | 'chat' | 'script' | 'sales'>(
    'attendees'
  );
  const [privateMessages, setPrivateMessages] = useState<Array<{ from: string; text: string }>>([]);
  const [chatInput, setChatInput] = useState('');

  // S21 Teleprompter & S22 Live Sales
  const [scriptText, setScriptText] = useState('');
  const [scriptSaved, setScriptSaved] = useState(false);
  const [productsList, setProductsList] = useState<ProductDTO[]>(initialProducts);
  const [activeProduct, setActiveProduct] = useState<ProductDTO | null>(null);
  const [prodName, setProdName] = useState('');
  const [prodPrice, setProdPrice] = useState('29');
  const [prodUrl, setProdUrl] = useState('');

  // Live & Ended (S24) state
  const [activeStream, setActiveStream] = useState(initialActiveStream);
  const [recordingDownloadUrl, setRecordingDownloadUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [upgradeMessage, setUpgradeMessage] = useState('');

  const videoRef = useRef<HTMLVideoElement>(null);
  const screenRef = useRef<HTMLVideoElement>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    if (phase === 'ended') return;
    if (!navigator.mediaDevices?.getUserMedia) {
      setCamNotice('Camera unavailable in this browser — studio controls remain active.');
      return;
    }
    navigator.mediaDevices
      .getUserMedia({ video: true, audio: true })
      .then((s) => {
        mediaStreamRef.current = s;
        if (videoRef.current) videoRef.current.srcObject = s;
      })
      .catch(() => {
        setCamNotice('Camera/mic permission denied — you can still enter and manage the broadcast.');
      });

    return () => {
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [phase]);

  const toggleScreenShare = async () => {
    if (sharingScreen) {
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
      setSharingScreen(false);
      return;
    }
    try {
      const s = await navigator.mediaDevices.getDisplayMedia({ video: true });
      screenStreamRef.current = s;
      setSharingScreen(true);
      setTimeout(() => {
        if (screenRef.current) screenRef.current.srcObject = s;
      }, 50);
      s.getVideoTracks()[0]?.addEventListener('ended', () => setSharingScreen(false));
    } catch {
      // user cancelled screen share picker
    }
  };

  const persistStage = async (patch: {
    layout?: (typeof LAYOUTS)[number];
    frameShape?: (typeof SHAPES)[number];
    orientation?: 'landscape' | 'portrait';
    activeBanner?: string | null;
    activeTicker?: string | null;
  }) => {
    await updateStageAction({
      roomId: room.id,
      layout: patch.layout,
      frameShape: patch.frameShape,
      orientation: patch.orientation,
      stage:
        patch.activeBanner !== undefined || patch.activeTicker !== undefined
          ? {
              activeBanner: patch.activeBanner,
              activeTicker: patch.activeTicker,
            }
          : undefined,
    });
  };

  const handleGoLive = async () => {
    setError(null);
    setBusy(true);
    try {
      const res = await studioGoLiveAction({
        roomId: room.id,
        title,
        destinationIds: recordingOnly ? [] : selectedDestIds,
        quality,
        autoRecord,
        recordingOnly,
      });
      if (!res.ok) {
        if (res.code) {
          setUpgradeMessage(res.error ?? 'Plan limit reached.');
          setUpgradeOpen(true);
          return;
        }
        setError(res.error ?? 'Could not start broadcast');
        return;
      }
      if (res.data) {
        setActiveStream({
          id: res.data.streamId,
          title,
          status: 'live',
          autoRecord: autoRecord || recordingOnly,
        });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleEndBroadcast = async () => {
    if (!activeStream) return;
    setError(null);
    setBusy(true);
    try {
      const res = await studioEndAction(activeStream.id);
      if (!res.ok) {
        setError(res.error ?? 'Failed to end broadcast');
        return;
      }
      setRecordingDownloadUrl(res.data?.downloadUrl ?? null);
      setActiveStream(null);
      setPhase('ended');
    } finally {
      setBusy(false);
    }
  };

  const guestJoinUrl = `${appUrl}/join/${inviteToken}`;
  const renderPreviewUrl = `/render/${room.id}?token=${encodeURIComponent(room.renderToken)}`;

  // S15 LOBBY
  if (phase === 'lobby') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4">
        <div className="w-full max-w-lg rounded-2xl border border-border bg-card p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <Radio className="h-4 w-4" />
              </span>
              <span className="font-bold">{APP_NAME} Studio</span>
            </div>
            <Link href="/studio" className="text-xs text-muted-foreground hover:underline">
              Back to Studio Hub
            </Link>
          </div>

          <h1 className="mt-4 text-xl font-bold">Studio Lobby</h1>
          <p className="mt-1 text-xs text-muted-foreground">
            Check your camera and microphone before entering the production room.
          </p>

          <div className="mt-4 aspect-video overflow-hidden rounded-xl border border-border bg-slate-950">
            {camNotice ? (
              <div className="flex h-full items-center justify-center p-4 text-center text-xs text-slate-400">
                {camNotice}
              </div>
            ) : (
              <video ref={videoRef} autoPlay muted playsInline className="h-full w-full object-cover" />
            )}
          </div>

          <div className="mt-3 flex justify-center gap-2">
            <button
              type="button"
              onClick={() => setMicOn((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium"
            >
              {micOn ? <Mic className="h-3.5 w-3.5" /> : <MicOff className="h-3.5 w-3.5 text-destructive" />}
              <span>{micOn ? 'Mic On' : 'Muted'}</span>
            </button>
            <button
              type="button"
              onClick={() => setCamOn((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium"
            >
              {camOn ? <Video className="h-3.5 w-3.5" /> : <VideoOff className="h-3.5 w-3.5 text-destructive" />}
              <span>{camOn ? 'Cam On' : 'Cam Off'}</span>
            </button>
          </div>

          <div className="mt-4 space-y-3">
            <div>
              <label htmlFor="host-name" className="block text-sm font-medium">
                Display Name
              </label>
              <input
                id="host-name"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              />
            </div>
            <button
              type="button"
              onClick={() => setPhase('room')}
              className="w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:opacity-90"
            >
              Enter Studio Room
            </button>
          </div>
        </div>
      </div>
    );
  }

  // S24 STUDIO ENDED
  if (phase === 'ended') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4">
        <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8 text-center shadow-sm">
          <span className="inline-block rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-600">
            Broadcast Ended
          </span>
          <h1 className="mt-4 text-2xl font-bold">{title}</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Your studio session has wrapped up cleanly.
          </p>

          <div className="mt-6 flex flex-col gap-3">
            {recordingDownloadUrl && (
              <a
                href={recordingDownloadUrl}
                download
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:opacity-90"
              >
                <Download className="h-4 w-4" />
                <span>Download Recording (MP4)</span>
              </a>
            )}
            <Link
              href="/content"
              className="rounded-lg border border-border px-4 py-2.5 text-sm font-medium hover:bg-muted"
            >
              Open My Content
            </Link>
            <Link
              href="/"
              className="rounded-lg border border-border px-4 py-2.5 text-sm font-medium text-muted-foreground hover:bg-muted"
            >
              Back to Dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // S16 STUDIO ROOM
  return (
    <div className="flex min-h-screen flex-col bg-bg-deep text-foreground">
      {/* Top Bar */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-card px-4 py-2.5">
        <div className="flex items-center gap-3">
          <Link href="/studio" className="heading-display text-sm tracking-[0.16em]">
            {APP_NAME}
          </Link>
          <input
            type="text"
            aria-label="Session title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="rounded-xl border border-border bg-bg-deep px-3 py-1 text-sm font-medium text-foreground"
          />
          {activeStream && <StatusBadge status={activeStream.status} />}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={renderPreviewUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="emerald-pill inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium"
          >
            <span>Composite Preview</span>
            <ExternalLink className="h-3 w-3" />
          </a>

          <button
            type="button"
            onClick={() => setDestModalOpen(true)}
            className="emerald-pill inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium"
          >
            <Radio className="h-3.5 w-3.5" />
            <span>
              {recordingOnly
                ? 'Recording Only'
                : `Destinations (${selectedDestIds.length})`}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (quality === 720 && maxHeight < 1080) {
                setUpgradeMessage('1080p Full HD studio streaming requires the Standard plan or higher.');
                setUpgradeOpen(true);
                return;
              }
              setQuality((q) => (q === 720 ? 1080 : 720));
            }}
            className="emerald-pill inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium"
          >
            <span>{quality}p</span>
            {maxHeight < 1080 && <Lock className="h-3 w-3 text-copper-300/70" />}
          </button>

          {activeStream ? (
            <button
              type="button"
              disabled={busy}
              onClick={handleEndBroadcast}
              className="inline-flex items-center gap-1.5 rounded-full bg-destructive px-4 py-1.5 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-60"
            >
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Square className="h-3.5 w-3.5" />}
              <span>End Broadcast</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={handleGoLive}
              className="metal copper-pill inline-flex items-center gap-1.5 px-4 py-1.5 text-xs disabled:opacity-60"
            >
              {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{recordingOnly ? 'Start Recording' : 'Go Live'}</span>
            </button>
          )}
        </div>
      </header>

      {error && (
        <div className="bg-red-600/20 px-4 py-2 text-xs text-red-200">{error}</div>
      )}

      {/* Main Studio Body */}
      <div className="flex flex-1 flex-col lg:flex-row">
        {/* Stage & Controls */}
        <div className="flex flex-1 flex-col justify-between p-4">
          {/* Layout & Orientation toolbar */}
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <LayoutGrid className="h-4 w-4 text-slate-400" />
              {LAYOUTS.map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => {
                    setLayout(l);
                    void persistStage({ layout: l });
                  }}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize ${
                    layout === l ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {l}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              {SHAPES.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => {
                    setFrameShape(s);
                    void persistStage({ frameShape: s });
                  }}
                  className={`rounded-md px-2 py-1 text-xs capitalize ${
                    frameShape === s ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {s}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  const next = orientation === 'landscape' ? 'portrait' : 'landscape';
                  setOrientation(next);
                  void persistStage({ orientation: next });
                }}
                className="rounded-md border border-white/15 px-2.5 py-1 text-xs font-medium hover:bg-white/10"
              >
                {orientation === 'landscape' ? '16:9 Landscape' : '9:16 Portrait'}
              </button>
            </div>
          </div>

          {/* Stage Canvas */}
          <div
            data-testid="studio-stage"
            data-orientation={orientation}
            data-layout={layout}
            className={`relative mx-auto flex w-full flex-col justify-between overflow-hidden rounded-2xl border border-white/15 bg-black p-4 ${
              orientation === 'portrait' ? 'aspect-[9/16] max-h-[68vh] max-w-sm' : 'aspect-video max-w-4xl'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="rounded bg-indigo-600 px-2 py-0.5 text-xs font-bold">
                {APP_NAME}
              </span>
              {activeStream && (
                <span className="rounded bg-red-600 px-2 py-0.5 text-xs font-bold">
                  {recordingOnly ? 'REC' : 'LIVE'}
                </span>
              )}
            </div>

            <div
              className={`my-2 grid flex-1 gap-3 ${
                sharingScreen && layout !== 'solo' ? 'grid-cols-2' : 'grid-cols-1'
              }`}
            >
              <div
                className={`relative flex items-center justify-center overflow-hidden bg-slate-900 ${
                  frameShape === 'circle'
                    ? 'aspect-square mx-auto rounded-full'
                    : frameShape === 'rounded'
                      ? 'rounded-2xl'
                      : 'rounded-none'
                }`}
              >
                {camOn && !camNotice ? (
                  <video
                    ref={videoRef}
                    autoPlay
                    muted
                    playsInline
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="text-sm text-slate-400">{displayName}</span>
                )}
                <span className="absolute bottom-2 left-2 rounded bg-black/70 px-2 py-0.5 text-xs">
                  {displayName} (Host)
                </span>
              </div>

              {sharingScreen && (
                <div className="relative flex items-center justify-center overflow-hidden rounded-xl bg-slate-900">
                  <video ref={screenRef} autoPlay muted playsInline className="h-full w-full object-contain" />
                  <span className="absolute bottom-2 left-2 rounded bg-black/70 px-2 py-0.5 text-xs">
                    Screen Share
                  </span>
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              {activeProduct && (
                <div className="ml-auto w-56 rounded-xl border border-white/15 bg-slate-900/95 p-3 text-left shadow-lg">
                  <p className="text-xs font-bold text-indigo-300">LIVE OFFER</p>
                  <p className="mt-0.5 text-sm font-semibold">{activeProduct.name}</p>
                  {activeProduct.priceCents !== null && (
                    <p className="text-xs text-emerald-400">
                      ${(activeProduct.priceCents / 100).toFixed(2)}
                    </p>
                  )}
                  <p className="mt-1 truncate font-mono text-[10px] text-slate-400">
                    {activeProduct.url}
                  </p>
                </div>
              )}
              {bannerText && (
                <div className="inline-block rounded-md bg-indigo-600 px-3 py-1 text-sm font-semibold">
                  {bannerText}
                </div>
              )}
              {tickerText && (
                <div className="rounded bg-black/80 px-3 py-1 text-xs text-slate-200">
                  {tickerText}
                </div>
              )}
            </div>
          </div>

          {/* Bottom Controls */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setMicOn((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-medium ${
                micOn ? 'bg-slate-800 hover:bg-slate-700' : 'bg-red-600 hover:bg-red-500'
              }`}
            >
              {micOn ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
              <span>{micOn ? 'Mic' : 'Muted'}</span>
            </button>
            <button
              type="button"
              onClick={() => setCamOn((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-medium ${
                camOn ? 'bg-slate-800 hover:bg-slate-700' : 'bg-red-600 hover:bg-red-500'
              }`}
            >
              {camOn ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
              <span>{camOn ? 'Camera' : 'Cam Off'}</span>
            </button>
            <button
              type="button"
              onClick={toggleScreenShare}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-medium ${
                sharingScreen ? 'bg-indigo-600' : 'bg-slate-800 hover:bg-slate-700'
              }`}
            >
              <MonitorUp className="h-4 w-4" />
              <span>{sharingScreen ? 'Stop Share' : 'Share Screen'}</span>
            </button>
          </div>
        </div>

        {/* Right Rail (S19 Attendees / Overlays / Private Chat / Script / Sales) */}
        <aside className="w-full border-t border-border bg-card p-4 lg:w-80 lg:border-l lg:border-t-0">
          <div className="grid grid-cols-5 gap-1 rounded-lg bg-slate-950 p-1 text-[11px]">
            <button
              type="button"
              onClick={() => setRailTab('attendees')}
              className={`inline-flex items-center justify-center gap-1 rounded-md py-1.5 font-medium ${
                railTab === 'attendees' ? 'bg-slate-800 text-white' : 'text-slate-400'
              }`}
            >
              <Users className="h-3 w-3" />
              <span>Guests</span>
            </button>
            <button
              type="button"
              onClick={() => setRailTab('overlays')}
              className={`inline-flex items-center justify-center gap-1 rounded-md py-1.5 font-medium ${
                railTab === 'overlays' ? 'bg-slate-800 text-white' : 'text-slate-400'
              }`}
            >
              <Sliders className="h-3 w-3" />
              <span>Setup</span>
            </button>
            <button
              type="button"
              onClick={() => setRailTab('chat')}
              className={`inline-flex items-center justify-center gap-1 rounded-md py-1.5 font-medium ${
                railTab === 'chat' ? 'bg-slate-800 text-white' : 'text-slate-400'
              }`}
            >
              <MessageSquare className="h-3 w-3" />
              <span>Chat</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (!teleprompterEnabled) {
                  setUpgradeMessage('Studio Teleprompter requires the Professional plan or higher.');
                  setUpgradeOpen(true);
                  return;
                }
                setRailTab('script');
              }}
              className={`inline-flex items-center justify-center gap-1 rounded-md py-1.5 font-medium ${
                railTab === 'script' ? 'bg-slate-800 text-white' : 'text-slate-400'
              }`}
            >
              <span>Script</span>
              {!teleprompterEnabled && <Lock className="h-2.5 w-2.5" />}
            </button>
            <button
              type="button"
              onClick={() => {
                if (!liveSalesEnabled) {
                  setUpgradeMessage('Live Sales cards require the Professional plan or higher.');
                  setUpgradeOpen(true);
                  return;
                }
                setRailTab('sales');
              }}
              className={`inline-flex items-center justify-center gap-1 rounded-md py-1.5 font-medium ${
                railTab === 'sales' ? 'bg-slate-800 text-white' : 'text-slate-400'
              }`}
            >
              <span>Sales</span>
              {!liveSalesEnabled && <Lock className="h-2.5 w-2.5" />}
            </button>
          </div>

          {railTab === 'attendees' && (
            <div className="mt-4 space-y-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-300">Guest Capacity</span>
                <span className="text-slate-400">
                  0 of {maxGuests} ({planName})
                </span>
              </div>

              <div className="space-y-2 rounded-xl border border-white/10 bg-slate-950 p-3">
                <p className="text-xs font-medium text-slate-300">Invite Guest Link</p>
                <input
                  type="text"
                  readOnly
                  data-testid="guest-invite-url"
                  value={guestJoinUrl}
                  className="w-full rounded border border-white/10 bg-slate-900 px-2 py-1.5 font-mono text-[11px] text-slate-200"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard.writeText(guestJoinUrl);
                      setCopiedInvite(true);
                      setTimeout(() => setCopiedInvite(false), 1600);
                    }}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-indigo-600 py-1.5 text-xs font-medium hover:bg-indigo-500"
                  >
                    {copiedInvite ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedInvite ? 'Copied' : 'Copy Invite'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await regenerateInviteLinkAction(room.id);
                      if (res.ok && res.data) setInviteToken(res.data.inviteToken);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-2.5 py-1.5 text-xs hover:bg-white/10"
                    title="Regenerate invite link"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-white/10 bg-slate-950 p-3 text-xs">
                <p className="font-medium text-white">{displayName}</p>
                <p className="text-slate-400">Host · On Stage</p>
              </div>
            </div>
          )}

          {railTab === 'overlays' && (
            <div className="mt-4 space-y-4 text-xs">
              <div>
                <label htmlFor="studio-banner" className="block font-medium text-slate-300">
                  Lower-Third Banner
                </label>
                <input
                  id="studio-banner"
                  type="text"
                  value={bannerText}
                  onChange={(e) => setBannerText(e.target.value)}
                  onBlur={() => void persistStage({ activeBanner: bannerText || null })}
                  placeholder="Welcome to today's livestream!"
                  className="mt-1 w-full rounded-lg border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white"
                />
              </div>

              <div>
                <label htmlFor="studio-ticker" className="block font-medium text-slate-300">
                  Scrolling Ticker
                </label>
                <input
                  id="studio-ticker"
                  type="text"
                  value={tickerText}
                  onChange={(e) => setTickerText(e.target.value)}
                  onBlur={() => void persistStage({ activeTicker: tickerText || null })}
                  placeholder="Subscribe and drop your questions in chat..."
                  className="mt-1 w-full rounded-lg border border-white/15 bg-slate-950 px-3 py-2 text-xs text-white"
                />
              </div>
            </div>
          )}

          {railTab === 'chat' && (
            <div className="mt-4 flex h-80 flex-col justify-between">
              <div className="space-y-2 overflow-y-auto text-xs">
                {privateMessages.length === 0 ? (
                  <p className="text-slate-400">Private backchannel messages with guests appear here.</p>
                ) : (
                  privateMessages.map((m, i) => (
                    <div key={i} className="rounded-lg bg-slate-950 p-2">
                      <span className="font-semibold text-indigo-400">{m.from}: </span>
                      <span>{m.text}</span>
                    </div>
                  ))
                )}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!chatInput.trim()) return;
                  setPrivateMessages((prev) => [...prev, { from: displayName, text: chatInput.trim() }]);
                  setChatInput('');
                }}
                className="mt-2 flex gap-2"
              >
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Message backstage..."
                  className="flex-1 rounded-lg border border-white/15 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium"
                >
                  Send
                </button>
              </form>
            </div>
          )}

          {/* S21 Teleprompter */}
          {railTab === 'script' && (
            <div className="mt-4 space-y-3 text-xs">
              <label htmlFor="studio-script" className="block font-medium text-slate-300">
                Teleprompter Script
              </label>
              <textarea
                id="studio-script"
                rows={10}
                value={scriptText}
                onChange={(e) => {
                  setScriptText(e.target.value);
                  setScriptSaved(false);
                }}
                placeholder="Paste your show notes or script here..."
                className="w-full rounded-lg border border-white/15 bg-slate-950 p-2.5 text-xs text-white"
              />
              <button
                type="button"
                onClick={async () => {
                  const res = await saveStudioScriptAction({
                    roomId: room.id,
                    script: scriptText,
                  });
                  if (res.ok) setScriptSaved(true);
                }}
                className="w-full rounded-lg bg-indigo-600 py-2 text-xs font-semibold hover:bg-indigo-500"
              >
                {scriptSaved ? 'Script Saved' : 'Save Script'}
              </button>
            </div>
          )}

          {/* S22 Live Sales */}
          {railTab === 'sales' && (
            <div className="mt-4 space-y-4 text-xs">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const res = await createProductAction({
                    name: prodName,
                    priceCents: Math.round(Number(prodPrice || 0) * 100),
                    url: prodUrl,
                  });
                  if (res.ok && res.data) {
                    setProductsList((prev) => [res.data!, ...prev]);
                    setProdName('');
                    setProdUrl('');
                  }
                }}
                className="space-y-2 rounded-xl border border-white/10 bg-slate-950 p-3"
              >
                <p className="font-semibold text-slate-200">Add Product Card</p>
                <input
                  type="text"
                  required
                  placeholder="Product Name"
                  value={prodName}
                  onChange={(e) => setProdName(e.target.value)}
                  className="w-full rounded border border-white/15 bg-slate-900 px-2 py-1.5 text-xs text-white"
                />
                <input
                  type="number"
                  step="0.01"
                  required
                  placeholder="Price ($)"
                  value={prodPrice}
                  onChange={(e) => setProdPrice(e.target.value)}
                  className="w-full rounded border border-white/15 bg-slate-900 px-2 py-1.5 text-xs text-white"
                />
                <input
                  type="url"
                  required
                  placeholder="https://shop.example.com/item"
                  value={prodUrl}
                  onChange={(e) => setProdUrl(e.target.value)}
                  className="w-full rounded border border-white/15 bg-slate-900 px-2 py-1.5 text-xs text-white"
                />
                <button
                  type="submit"
                  className="w-full rounded-lg bg-indigo-600 py-1.5 font-semibold"
                >
                  Add Product
                </button>
              </form>

              <div className="space-y-2">
                {productsList.map((p) => {
                  const showing = activeProduct?.id === p.id;
                  return (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-slate-950 p-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{p.name}</p>
                        {p.priceCents !== null && (
                          <p className="text-emerald-400">${(p.priceCents / 100).toFixed(2)}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setActiveProduct(showing ? null : p)}
                          className={`rounded px-2 py-1 text-[11px] font-medium ${
                            showing ? 'bg-red-600' : 'bg-indigo-600'
                          }`}
                        >
                          {showing ? 'Hide' : 'Show'}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteProductAction(p.id);
                            setProductsList((prev) => prev.filter((x) => x.id !== p.id));
                            if (showing) setActiveProduct(null);
                          }}
                          className="rounded border border-white/15 px-1.5 py-1 text-[11px] text-red-400"
                        >
                          ×
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* S17 Broadcast To Modal */}
      {destModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-white/15 bg-slate-900 p-6 text-white">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Broadcast Destinations</h2>
              <button
                type="button"
                onClick={() => setDestModalOpen(false)}
                className="rounded p-1 hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-sm">
              <label className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-950 px-3 py-2.5">
                <span>Recording-only mode (save to My Content)</span>
                <input
                  type="checkbox"
                  checked={recordingOnly}
                  onChange={(e) => setRecordingOnly(e.target.checked)}
                />
              </label>

              <label className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-950 px-3 py-2.5">
                <span>Auto-record broadcast (MP4)</span>
                <input
                  type="checkbox"
                  checked={autoRecord}
                  onChange={(e) => setAutoRecord(e.target.checked)}
                />
              </label>

              {!recordingOnly && (
                <div className="space-y-2 pt-2">
                  <p className="text-xs text-slate-400">
                    Destinations ({selectedDestIds.length} of {maxDestinations})
                  </p>
                  {destinations.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      No destinations connected yet. Enable Recording-only mode or add a destination.
                    </p>
                  ) : (
                    destinations.map((d) => {
                      const checked = selectedDestIds.includes(d.id);
                      return (
                        <label
                          key={d.id}
                          className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-xs"
                        >
                          <span>{d.displayName}</span>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setSelectedDestIds((prev) =>
                                prev.includes(d.id) ? prev.filter((x) => x !== d.id) : [...prev, d.id]
                              )
                            }
                          />
                        </label>
                      );
                    })
                  )}
                </div>
              )}
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setDestModalOpen(false)}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      <UpgradeModal
        open={upgradeOpen}
        onClose={() => setUpgradeOpen(false)}
        message={upgradeMessage}
        requiredPlan="standard"
      />
    </div>
  );
}
