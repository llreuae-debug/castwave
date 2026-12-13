import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight,
  CalendarClock,
  Film,
  KeyRound,
  MessageSquare,
  PlaySquare,
  Radio,
  Users,
  Video,
} from 'lucide-react';
import { APP_NAME } from '@/config/brand';
import { CastwaveLogo } from '@/components/castwave-logo';
import { SectionHeader } from '@/components/ui/emerald';
import { JsonLd } from '@/components/json-ld';

export const metadata: Metadata = {
  title: `${APP_NAME} — Stream Everywhere at Once`,
  description:
    'Castwave is a cloud multistreaming studio, OBS/RTMP encoder relay, and pre-recorded stream scheduler for YouTube, Facebook Pages, Twitch, and Custom RTMP.',
  alternates: { canonical: '/landing' },
  openGraph: {
    title: `${APP_NAME} — Stream Everywhere at Once`,
    description:
      'Broadcast live or schedule pre-recorded videos simultaneously to YouTube, Facebook Pages, Twitch, and Custom RTMP.',
    url: '/landing',
  },
};

const FAQ_ITEMS = [
  {
    q: 'What is Castwave?',
    a: 'Castwave is a cloud multistreaming platform that receives one video feed—from our Browser Studio, an external encoder like OBS Studio, or an uploaded pre-recorded video—and relays it simultaneously to multiple streaming destinations.',
  },
  {
    q: 'Which streaming platforms does Castwave support?',
    a: 'Castwave connects via OAuth to YouTube, Facebook Pages, and Twitch, and supports any other platform (such as LinkedIn, Kick, X, or self-hosted servers) using Custom RTMP or RTMPS.',
  },
  {
    q: 'Which ingest protocols can I use with OBS or vMix?',
    a: 'Free workspaces support RTMP ingest. Paid plans (Basic and above) unlock encrypted RTMPS, SRT, and WebRTC WHIP ingest.',
  },
  {
    q: 'How are my platform tokens and stream keys protected?',
    a: 'Every OAuth token and RTMP stream key is encrypted at rest using AES-256-GCM before being written to Postgres and is never sent back to the browser after saving.',
  },
  {
    q: 'Can I schedule pre-recorded videos to go live automatically?',
    a: 'Yes. Upload an MP4, MOV, or WebM video, pick your destinations, choose a timezone-aware date and time (up to 60 days ahead), and Castwave starts and ends the broadcast automatically.',
  },
];

const PLATFORMS = ['YouTube', 'Facebook Live', 'Twitch', 'LinkedIn', 'Kick', 'Custom RTMP'];

const FEATURES = [
  {
    icon: Video,
    title: 'Browser Studio',
    desc: 'Go live with guests, layouts, portrait mode, overlays, and MP4 recording right from your browser.',
  },
  {
    icon: KeyRound,
    title: 'External Encoders',
    desc: 'Push once from OBS or vMix over RTMP, RTMPS, SRT, or WHIP and fan out to every destination.',
  },
  {
    icon: Film,
    title: 'Pre-recorded Streams',
    desc: 'Upload videos, schedule up to 60 days ahead, loop, or run recurring series automatically.',
  },
  {
    icon: MessageSquare,
    title: 'Unified Live Chat',
    desc: 'Read viewer comments from YouTube, Twitch, and Facebook in one calm rail and highlight them on stage.',
  },
  {
    icon: PlaySquare,
    title: 'Embeddable Players',
    desc: 'Host your own HLS player or branded streaming website with password protection and domain rules.',
  },
  {
    icon: Users,
    title: 'Team Workspaces',
    desc: 'Invite admins and cohosts with role-based permissions and isolated workspace security.',
  },
];

export default function LandingPage() {
  const appUrl = process.env.APP_URL || 'http://localhost:3000';

  const softwareSchema = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: APP_NAME,
    applicationCategory: 'MultimediaApplication',
    operatingSystem: 'Web',
    url: `${appUrl}/landing`,
    description:
      'Cloud multistreaming studio, OBS/RTMP encoder relay, and pre-recorded stream scheduler.',
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
    },
  };

  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQ_ITEMS.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.a,
      },
    })),
  };

  return (
    <div className="min-h-screen">
      <JsonLd data={softwareSchema} />
      <JsonLd data={faqSchema} />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-cream focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-ink"
      >
        Skip to main content
      </a>
      {/* Top Nav */}
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <Link href="/landing">
          <CastwaveLogo size={34} />
        </Link>
        <nav className="hidden items-center gap-6 text-sm text-copper-300 md:flex">
          <a href="#features" className="hover:text-copper-100">
            Features
          </a>
          <Link href="/pricing" className="hover:text-copper-100">
            Pricing
          </Link>
          <Link href="/design" className="hover:text-copper-100">
            Design System
          </Link>
        </nav>
        <div className="flex items-center gap-3">
          <Link href="/auth" className="emerald-pill px-4 py-2 text-xs font-medium">
            Sign in
          </Link>
          <Link href="/auth" className="metal copper-pill px-5 py-2 text-xs">
            Start Free
          </Link>
        </div>
      </header>

      {/* Hero */}
      <main id="main-content">
      <section className="mx-auto grid max-w-6xl items-center gap-12 px-6 py-12 lg:grid-cols-2 lg:py-20">
        <div className="space-y-6">
          <span className="emerald-pill inline-flex items-center gap-2 px-3.5 py-1 text-xs">
            <span className="h-2 w-2 animate-pulse rounded-full bg-live" />
            <span>Multistreaming Studio &amp; Cloud Relay</span>
          </span>
          <h1 className="heading-display text-4xl leading-tight sm:text-5xl lg:text-6xl">
            Stream Everywhere at Once
          </h1>
          <p className="max-w-lg text-base text-foreground/80">
            Send one broadcast from your browser studio, OBS encoder, or uploaded video — {APP_NAME}{' '}
            relays it simultaneously to YouTube, Facebook, Twitch, and any custom RTMP server.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              href="/auth"
              className="metal copper-pill inline-flex items-center gap-2 px-7 py-3 text-sm"
            >
              <span>Start Free</span>
              <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
            </Link>
            <Link href="/pricing" className="emerald-pill px-6 py-3 text-sm font-medium">
              See Pricing
            </Link>
          </div>
        </div>

        {/* Floating Emerald & Copper Mock Composition */}
        <div className="relative mx-auto w-full max-w-md space-y-4">
          <div className="metal metal-card p-6">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-widest text-ink/75">
                Instant Studio
              </span>
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-bg-deep text-copper-300">
                <Radio className="h-4 w-4" strokeWidth={1.5} />
              </span>
            </div>
            <p className="mt-4 text-xl font-semibold text-ink">Weekly Creator Keynote</p>
            <p className="mt-1 font-mono text-xs text-ink/80">rtmp://ingest.castwave.app · 1080p</p>
          </div>

          <div className="cream-card flex items-center justify-between p-5">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                Active Relay
              </p>
              <p className="mt-0.5 text-base font-semibold text-ink">YouTube · Twitch · Facebook</p>
            </div>
            <span className="metal flex h-10 w-10 items-center justify-center rounded-full text-ink">
              <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
            </span>
          </div>
        </div>
      </section>

      {/* Supported Platforms */}
      <section className="border-y border-border bg-bg-deep/50 py-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-8 px-6">
          {PLATFORMS.map((p) => (
            <span key={p} className="heading-display text-xs tracking-[0.16em] opacity-80">
              {p}
            </span>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-6xl space-y-6 px-6 py-16">
        <SectionHeader label="How It Works" />
        <div className="grid gap-6 md:grid-cols-3">
          {[
            {
              num: '01',
              title: 'Choose Your Source',
              desc: 'Enter the Browser Studio with guests, connect OBS via RTMP/SRT, or upload a pre-recorded video.',
            },
            {
              num: '02',
              title: 'Pick Destinations',
              desc: 'Toggle YouTube, Facebook Pages, Twitch, Stream Players, and any Custom RTMP server.',
            },
            {
              num: '03',
              title: 'Go Live or Schedule',
              desc: 'Broadcast immediately or schedule weeks ahead — our cloud relay handles the fan-out.',
            },
          ].map((step) => (
            <div key={step.num} className="green-tile p-6">
              <span className="font-mono text-2xl font-light text-copper-300">{step.num}</span>
              <h3 className="mt-3 text-lg font-medium text-cream">{step.title}</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">{step.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto max-w-6xl space-y-6 px-6 py-8">
        <SectionHeader label="Everything You Need to Broadcast" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <div key={f.title} className="green-tile p-6">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-bg-deep text-copper-300">
                  <Icon className="h-5 w-5" strokeWidth={1.5} />
                </div>
                <h3 className="mt-4 text-base font-medium text-cream">{f.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{f.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Cream Focal Benefit Card */}
      <section className="mx-auto max-w-6xl px-6 py-12">
        <div className="cream-card flex flex-col items-start justify-between gap-6 p-8 sm:flex-row sm:items-center sm:p-10">
          <div className="max-w-xl">
            <span className="text-xs font-semibold uppercase tracking-widest text-ink-muted">
              Zero Extra Bandwidth
            </span>
            <h2 className="mt-2 font-display text-2xl font-normal uppercase tracking-[0.08em] text-ink sm:text-3xl">
              Upload Once. Reach Every Audience.
            </h2>
            <p className="mt-2 text-sm text-ink-muted">
              Isolated `onfail=ignore` cloud relays ensure one unstable destination never interrupts
              the rest of your show.
            </p>
          </div>
          <Link href="/auth" className="metal copper-pill shrink-0 px-6 py-3 text-sm">
            Create Free Workspace
          </Link>
        </div>
      </section>

      {/* AEO / GEO Direct-Answer FAQ Section */}
      <section id="faq" className="mx-auto max-w-6xl space-y-6 px-6 py-12">
        <SectionHeader label="Frequently Asked Questions" />
        <div className="divide-y divide-border overflow-hidden rounded-3xl border border-border bg-card">
          {FAQ_ITEMS.map((item) => (
            <details key={item.q} className="group p-6">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-medium text-foreground sm:text-base">
                <span>{item.q}</span>
                <span className="text-copper-300 transition group-open:rotate-45">+</span>
              </summary>
              <p className="mt-3 max-w-3xl text-sm leading-relaxed text-muted-foreground">
                {item.a}
              </p>
            </details>
          ))}
        </div>
      </section>

      {/* Final CTA on Copper Metal */}
      <section className="mx-auto max-w-6xl px-6 py-12">
        <div className="metal metal-card flex flex-col items-center justify-between gap-6 p-8 text-center sm:flex-row sm:p-12 sm:text-left">
          <div>
            <h2 className="font-display text-2xl font-normal uppercase tracking-[0.1em] text-ink sm:text-3xl">
              Ready to Go Live?
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              Start on the Free plan with 2 destinations and upgrade anytime.
            </p>
          </div>
          <Link
            href="/auth"
            className="emerald-pill inline-flex items-center gap-2 px-7 py-3 text-sm font-medium"
          >
            <CalendarClock className="h-4 w-4" strokeWidth={1.5} />
            <span>Get Started Free</span>
          </Link>
        </div>
      </section>
      </main>

      {/* Footer */}
      <footer className="mt-12 border-t border-border bg-bg-deep py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-6 text-xs text-copper-300/75 sm:flex-row">
          <CastwaveLogo size={26} />
          <div className="flex gap-6">
            <Link href="/pricing" className="hover:text-copper-100">
              Pricing
            </Link>
            <Link href="/terms" className="hover:text-copper-100">
              Terms
            </Link>
            <Link href="/privacy" className="hover:text-copper-100">
              Privacy
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
