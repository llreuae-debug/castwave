import { eq } from 'drizzle-orm';
import { notFound } from 'next/navigation';
import { getDb, streamPlayers, websites } from '@castwave/db';
import { APP_NAME } from '@/config/brand';

export const dynamic = 'force-dynamic';

export default async function PublicWebsitePage({
  params,
}: {
  params: Promise<{ subdomain: string }>;
}) {
  const { subdomain } = await params;
  const db = getDb();

  const [site] = await db
    .select()
    .from(websites)
    .where(eq(websites.subdomain, subdomain.toLowerCase()))
    .limit(1);

  if (!site) notFound();

  const [player] = site.playerId
    ? await db
        .select({ embedToken: streamPlayers.embedToken, name: streamPlayers.name })
        .from(streamPlayers)
        .where(eq(streamPlayers.id, site.playerId))
        .limit(1)
    : [];

  const branding = (site.branding ?? {}) as { accentColor?: string; tagline?: string };
  const accent = branding.accentColor || '#4f46e5';

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <header className="border-b border-white/10 px-6 py-4">
        <div className="mx-auto flex max-w-5xl items-center justify-between">
          <div className="flex items-center gap-3">
            <span
              className="h-3 w-3 rounded-full"
              style={{ backgroundColor: accent }}
            />
            <h1 className="text-lg font-bold">{site.title}</h1>
          </div>
          <span className="text-xs text-slate-400">Powered by {APP_NAME}</span>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 p-6">
        {branding.tagline && <p className="text-sm text-slate-300">{branding.tagline}</p>}

        {player ? (
          <iframe
            src={`/embed/${player.embedToken}`}
            title={player.name}
            className="aspect-video w-full rounded-2xl border border-white/10 bg-black"
            allowFullScreen
          />
        ) : (
          <div className="flex aspect-video w-full flex-col items-center justify-center rounded-2xl border border-white/10 bg-slate-900 p-8 text-center">
            <p className="text-base font-semibold">{site.title}</p>
            <p className="mt-1 text-sm text-slate-400">
              No stream player is attached to this website yet.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
