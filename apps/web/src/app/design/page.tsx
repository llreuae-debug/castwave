import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Copy, Film, KeyRound, Plus, Radio, Sparkles, Video } from 'lucide-react';
import { CastwaveLogo } from '@/components/castwave-logo';
import { GlassTabsDemo } from '@/components/glass-tabs-demo';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { CopperMeterBar, SectionHeader } from '@/components/ui/emerald';
import { StatusBadge } from '@/components/status-badge';

export const metadata: Metadata = {
  title: 'Design System',
  description:
    'Cast Wave Live Emerald & Copper design tokens, Helvetica typography hierarchy, brushed metal cards, and Liquid Glass Tabs.',
  alternates: { canonical: '/design' },
  robots: { index: false },
};

export default function DesignShowcasePage() {
  return (
    <main id="main-content" className="mx-auto max-w-5xl space-y-12 px-4 py-10 sm:px-6 sm:py-12">
      <Breadcrumbs
        items={[
          { label: 'Home', href: '/landing' },
          { label: 'Design System', href: '/design' },
        ]}
      />
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-6">
        <div className="space-y-2">
          <CastwaveLogo size={38} />
          <h1 className="heading-display text-3xl sm:text-4xl">Emerald &amp; Copper Design System</h1>
          <p className="text-sm text-muted-foreground">
            Tokens, brushed copper metal cards, cream focal card, emerald tiles, pills, and typography.
          </p>
        </div>
        <div className="flex gap-2.5">
          <Link href="/landing" className="emerald-pill px-4 py-2 text-xs font-medium">
            Marketing Site
          </Link>
          <Link href="/" className="metal copper-pill px-4 py-2 text-xs">
            Open App
          </Link>
        </div>
      </header>

      {/* Brand Logo */}
      <section className="space-y-4">
        <SectionHeader label="Brand Logo (Transparent PNG)" />
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="emerald-tile flex flex-col items-center justify-center gap-3 p-6">
            <CastwaveLogo variant="stacked" size={156} />
            <span className="text-[11px] uppercase tracking-[0.14em] text-copper-300">
              Full Emblem Lockup
            </span>
          </div>
          <div className="emerald-tile flex flex-col items-center justify-center gap-5 p-6">
            <CastwaveLogo size={42} />
            <CastwaveLogo size={28} />
            <span className="text-[11px] uppercase tracking-[0.14em] text-copper-300">
              Horizontal Navigation Lockup
            </span>
          </div>
        </div>
      </section>

      {/* Liquid Glass Tabs */}
      <section className="space-y-4">
        <SectionHeader label="Liquid Glass Tabs" />
        <GlassTabsDemo />
      </section>

      {/* Swatches */}
      <section className="space-y-4">
        <SectionHeader label="Color Tokens" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {[
            { name: '--bg-deep', hex: '#06251D', style: { background: 'var(--bg-deep)' } },
            { name: '--bg', hex: '#0A3328', style: { background: 'var(--bg)' } },
            { name: '--surface', hex: '#0E3F32', style: { background: 'var(--surface)' } },
            { name: '--copper-grad', hex: 'Brushed Metal', style: { background: 'var(--copper-grad)' } },
            { name: '--cream', hex: '#F7F2EC', style: { background: 'var(--cream)' } },
          ].map((s) => (
            <div key={s.name} className="green-tile overflow-hidden p-3">
              <div className="h-14 rounded-xl border border-white/10" style={s.style} />
              <p className="mt-2 font-mono text-xs text-copper-100">{s.name}</p>
              <p className="text-[11px] text-muted-foreground">{s.hex}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Cards */}
      <section className="space-y-4">
        <SectionHeader label="Surfaces & Cards" />
        <div className="grid gap-6 md:grid-cols-3">
          {/* Brushed Copper Card */}
          <div className="metal metal-card flex flex-col justify-between p-6">
            <div>
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-semibold uppercase tracking-widest text-ink/70">
                  Instant Studio
                </span>
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-bg-deep text-copper-300">
                  <Video className="h-4 w-4" strokeWidth={1.5} />
                </span>
              </div>
              <h3 className="mt-4 text-xl font-semibold text-ink">Brushed Copper Card</h3>
              <p className="mt-1 text-xs text-ink-muted">
                Used sparingly (2–3 max per screen) for hero moments, stream keys, and Recommended plans.
              </p>
            </div>
            <div className="mt-6 flex items-center justify-between">
              <span className="font-mono text-xs text-ink/80">001 4920 88</span>
              <span className="emerald-pill inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-medium">
                Enter <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </div>
          </div>

          {/* Cream Focal Card */}
          <div className="cream-card flex flex-col justify-between p-6">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Focal Card
              </span>
              <h3 className="mt-3 text-xl font-semibold text-ink">Warm Cream Surface</h3>
              <p className="mt-1 text-xs text-ink-muted">
                High-contrast focal card for auth forms, upgrade modals, and key value callouts.
              </p>
            </div>
            <div className="mt-6 flex items-center justify-between">
              <span className="font-mono text-xs text-ink-muted">cw_live_9041</span>
              <span className="metal flex h-8 w-8 items-center justify-center rounded-full text-ink">
                <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
              </span>
            </div>
          </div>

          {/* Green Tile */}
          <div className="green-tile flex flex-col justify-between p-6">
            <div>
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-bg-deep text-copper-300">
                <Film className="h-5 w-5" strokeWidth={1.5} />
              </div>
              <h3 className="mt-4 text-lg font-medium text-cream">Emerald Green Tile</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                Secondary surface for source cards, stream lists, and settings panels.
              </p>
            </div>
            <div className="mt-6">
              <CopperMeterBar label="Storage" valueLabel="3.2 / 5 GB" percent={64} />
            </div>
          </div>
        </div>
      </section>

      {/* Buttons & Badges */}
      <section className="space-y-4">
        <SectionHeader label="Buttons, Pills & Status Badges" />
        <div className="green-tile flex flex-wrap items-center gap-3 p-6">
          <button type="button" className="metal copper-pill inline-flex items-center gap-1.5 px-5 py-2 text-sm">
            <Plus className="h-4 w-4" strokeWidth={1.5} />
            <span>Copper Pill</span>
          </button>
          <button type="button" className="emerald-pill inline-flex items-center gap-1.5 px-5 py-2 text-sm">
            <KeyRound className="h-4 w-4" strokeWidth={1.5} />
            <span>Emerald Pill</span>
          </button>
          <button
            type="button"
            className="metal flex h-10 w-10 items-center justify-center rounded-full text-ink"
            aria-label="Round copper icon button"
          >
            <Copy className="h-4 w-4" strokeWidth={1.5} />
          </button>
          <button
            type="button"
            className="inline-flex items-center gap-1.5 rounded-full bg-destructive px-4 py-2 text-xs font-semibold text-white"
          >
            <Radio className="h-3.5 w-3.5" />
            <span>End Broadcast</span>
          </button>
          <div className="ml-auto flex flex-wrap gap-2">
            <StatusBadge status="scheduled" />
            <StatusBadge status="live" />
            <StatusBadge status="ended" />
            <StatusBadge status="failed" />
            <StatusBadge status="connected" />
          </div>
        </div>
      </section>

      {/* Empty state */}
      <section className="space-y-4">
        <SectionHeader label="Empty State" />
        <div className="green-tile p-10 text-center">
          <Sparkles className="mx-auto h-10 w-10 text-copper-300" strokeWidth={1.5} />
          <h3 className="heading-display mt-4 text-lg">Ready for Your First Broadcast</h3>
          <p className="mx-auto mt-1 max-w-sm text-xs text-muted-foreground">
            Connect YouTube, Facebook, Twitch, or any custom RTMP server to stream everywhere at once.
          </p>
        </div>
      </section>
    </main>
  );
}
