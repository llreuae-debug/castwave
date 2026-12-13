import { eq } from 'drizzle-orm';
import { notFound } from 'next/navigation';
import { getDb, studioRooms, studioSetups } from '@castwave/db';
import { APP_NAME } from '@/config/brand';
import { verifyRenderToken } from '@/server/livekit';

export const dynamic = 'force-dynamic';

export default async function StudioRenderPage({
  params,
  searchParams,
}: {
  params: Promise<{ room: string }>;
  searchParams: Promise<{ token?: string }>;
}) {
  const { room: roomId } = await params;
  const { token } = await searchParams;

  const verified = token ? verifyRenderToken(token) : null;
  if (!verified || verified.roomId !== roomId) {
    notFound();
  }

  const db = getDb();
  const [room] = await db.select().from(studioRooms).where(eq(studioRooms.id, roomId)).limit(1);
  if (!room) notFound();

  const [setup] = room.setupId
    ? await db.select().from(studioSetups).where(eq(studioSetups.id, room.setupId)).limit(1)
    : [];

  const stage = (room.stage ?? {}) as {
    activeBanner?: string | null;
    activeTicker?: string | null;
    showLogo?: boolean;
    showNames?: boolean;
  };
  const brandColor = setup?.brandColor ?? '#4f46e5';
  const isPortrait = room.orientation === 'portrait';

  return (
    <div
      data-testid="studio-render-canvas"
      data-layout={room.layout}
      data-orientation={room.orientation}
      className={`relative flex h-screen w-screen flex-col justify-between overflow-hidden bg-slate-950 text-white ${
        isPortrait ? 'mx-auto max-w-[56.25vh]' : ''
      }`}
    >
      {/* Top logo overlay */}
      <div className="flex items-center justify-between p-6">
        {stage.showLogo !== false && (
          <div
            className="inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-bold shadow-md"
            style={{ backgroundColor: brandColor }}
          >
            <span>{APP_NAME}</span>
          </div>
        )}
        <span className="rounded-full bg-red-600 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider">
          LIVE
        </span>
      </div>

      {/* Stage area */}
      <div
        className={`grid flex-1 gap-4 px-6 py-2 ${
          room.layout === 'solo'
            ? 'grid-cols-1'
            : room.layout === 'sidebar'
              ? 'grid-cols-3'
              : 'grid-cols-2'
        }`}
      >
        <div
          className={`flex items-center justify-center bg-slate-900/90 border border-white/10 ${
            room.frameShape === 'circle'
              ? 'rounded-full aspect-square mx-auto'
              : room.frameShape === 'rounded'
                ? 'rounded-2xl'
                : 'rounded-none'
          } ${room.layout === 'sidebar' ? 'col-span-2' : ''}`}
        >
          <span className="text-sm font-medium text-slate-300">Host Video Track</span>
        </div>
        {room.layout !== 'solo' && (
          <div
            className={`flex items-center justify-center bg-slate-900/70 border border-white/10 ${
              room.frameShape === 'circle'
                ? 'rounded-full aspect-square mx-auto'
                : room.frameShape === 'rounded'
                  ? 'rounded-2xl'
                  : 'rounded-none'
            }`}
          >
            <span className="text-sm font-medium text-slate-400">Guest / Screen Track</span>
          </div>
        )}
      </div>

      {/* Lower-third banner & ticker */}
      <div className="space-y-2 pb-4">
        {stage.activeBanner && (
          <div className="mx-6">
            <div
              className="inline-block rounded-lg px-4 py-2 text-base font-semibold shadow-lg"
              style={{ backgroundColor: brandColor }}
            >
              {stage.activeBanner}
            </div>
          </div>
        )}
        {stage.activeTicker && (
          <div className="w-full bg-black/80 px-6 py-2 text-sm font-medium tracking-wide text-white">
            {stage.activeTicker}
          </div>
        )}
      </div>
    </div>
  );
}
