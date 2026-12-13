'use client';

import { useEffect, useRef, useState } from 'react';
import { Loader2, Mic, MicOff, Radio, Video, VideoOff } from 'lucide-react';
import { APP_NAME } from '@/config/brand';

export function GuestJoinClient({
  roomId,
  inviteToken,
}: {
  roomId: string;
  inviteToken: string;
}) {
  const [name, setName] = useState('');
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [camError, setCamError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);
  const [joined, setJoined] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [roomInfo, setRoomInfo] = useState<{ roomName: string; role: string } | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    let stream: MediaStream | null = null;
    if (!navigator.mediaDevices?.getUserMedia) {
      setCamError('Camera preview unavailable in this browser.');
      return;
    }
    navigator.mediaDevices
      .getUserMedia({ video: true, audio: true })
      .then((s) => {
        stream = s;
        if (videoRef.current) videoRef.current.srcObject = s;
      })
      .catch(() => {
        setCamError('Camera/microphone permission not granted — you can still join.');
      });

    return () => {
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setError(null);
    setJoining(true);
    try {
      const res = await fetch(
        `/api/studio/${roomId}/token?invite=${encodeURIComponent(inviteToken)}&name=${encodeURIComponent(
          name.trim()
        )}`
      );
      const data = (await res.json()) as {
        error?: string;
        roomName?: string;
        role?: string;
      };
      if (!res.ok) {
        setError(data.error ?? 'Could not join studio');
        return;
      }
      setRoomInfo({ roomName: data.roomName ?? roomId, role: data.role ?? 'guest' });
      setJoined(true);
    } finally {
      setJoining(false);
    }
  };

  if (joined) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-950 p-6 text-white">
        <div className="w-full max-w-2xl space-y-4 rounded-2xl border border-white/10 bg-slate-900 p-6 text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-medium text-emerald-300">
            Connected as Guest ({name})
          </span>
          <h1 className="text-xl font-bold">You are in the studio backstage</h1>
          <p className="text-sm text-slate-400">
            Room: {roomInfo?.roomName} · The host will bring you on stage shortly.
          </p>
          <div className="mx-auto aspect-video max-w-md overflow-hidden rounded-xl bg-black">
            <video ref={videoRef} autoPlay muted playsInline className="h-full w-full object-cover" />
          </div>
          <div className="flex justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => setMicOn((v) => !v)}
              className="rounded-lg border border-white/15 px-4 py-2 text-sm hover:bg-white/10"
            >
              {micOn ? 'Mute Mic' : 'Unmute Mic'}
            </button>
            <button
              type="button"
              onClick={() => setCamOn((v) => !v)}
              className="rounded-lg border border-white/15 px-4 py-2 text-sm hover:bg-white/10"
            >
              {camOn ? 'Turn Off Camera' : 'Turn On Camera'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-sm">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Radio className="h-4 w-4" />
          </span>
          <span className="font-bold">{APP_NAME} Studio</span>
        </div>

        <h1 className="mt-4 text-xl font-bold">Join as a Guest</h1>
        <p className="mt-1 text-xs text-muted-foreground">
          No account required. Check your camera and mic before entering.
        </p>

        <div className="mt-4 aspect-video overflow-hidden rounded-xl border border-border bg-slate-950">
          {camError ? (
            <div className="flex h-full items-center justify-center p-4 text-center text-xs text-slate-400">
              {camError}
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
            <span>{micOn ? 'Mic On' : 'Mic Muted'}</span>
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

        {error && (
          <div className="mt-4 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {error}
          </div>
        )}

        <form onSubmit={handleJoin} className="mt-4 space-y-3">
          <div>
            <label htmlFor="guest-name" className="block text-sm font-medium">
              Your Display Name
            </label>
            <input
              id="guest-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Jordan Taylor"
              className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={joining}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-60"
          >
            {joining && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>Join Studio</span>
          </button>
        </form>
      </div>
    </div>
  );
}
