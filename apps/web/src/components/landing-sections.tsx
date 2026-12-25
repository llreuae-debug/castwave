'use client';

import { useState } from 'react';
import Link from 'next/link';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  BarChart3,
  CalendarClock,
  Check,
  ChevronDown,
  Film,
  KeyRound,
  Layers,
  MessageSquare,
  Palette,
  Radio,
  ShieldCheck,
  Sparkles,
  Tv,
  Users,
  Video,
} from 'lucide-react';
import { GlassTabs } from '@/components/ui/glass-tabs';
import { CastwaveLogo } from '@/components/castwave-logo';

const PLATFORMS = [
  { name: 'YouTube', mode: 'Native OAuth', accent: 'border-red-200 bg-red-50/60 text-red-700' },
  { name: 'Facebook', mode: 'Native OAuth', accent: 'border-blue-200 bg-blue-50/60 text-blue-700' },
  { name: 'Twitch', mode: 'Native OAuth', accent: 'border-violet-200 bg-violet-50/60 text-violet-700' },
  { name: 'Instagram', mode: 'RTMP Key', accent: 'border-pink-200 bg-pink-50/60 text-pink-700' },
  { name: 'TikTok', mode: 'RTMP Key', accent: 'border-cyan-200 bg-cyan-50/60 text-cyan-700' },
  { name: 'LinkedIn', mode: 'RTMP Key', accent: 'border-sky-200 bg-sky-50/60 text-sky-700' },
  { name: 'X (Twitter)', mode: 'RTMP Key', accent: 'border-[#eeeeee] bg-[#f8f8f8] text-[#3a3a3a]' },
  { name: 'Kick', mode: 'RTMP Key', accent: 'border-emerald-200 bg-emerald-50/60 text-emerald-700' },
  { name: 'Custom RTMP', mode: 'Any Server', accent: 'border-amber-200 bg-amber-50/60 text-amber-700' },
];

const FEATURES = [
  {
    num: '01',
    title: 'Multistreaming',
    desc: 'Broadcast to multiple social platforms simultaneously from a single dashboard.',
    icon: Radio,
    href: '/help/multistream-to-youtube-facebook-twitch',
    cta: 'How multistreaming works',
  },
  {
    num: '02',
    title: 'Live Studio',
    desc: 'Browser-based studio with camera, mic, screen sharing, remote guests, and overlays.',
    icon: Video,
    href: '/help/browser-live-studio-with-guests',
    cta: 'How the studio works',
  },
  {
    num: '03',
    title: 'Pre-recorded Streaming',
    desc: 'Upload MP4, MOV, or WebM videos and stream them seamlessly as live broadcasts.',
    icon: Film,
    href: '/help/schedule-pre-recorded-live-stream',
    cta: 'How to stream a video',
  },
  {
    num: '04',
    title: 'Smart Scheduling',
    desc: 'Plan broadcasts in advance across timezones with automated cloud execution.',
    icon: CalendarClock,
    href: '/help/schedule-pre-recorded-live-stream',
    cta: 'How scheduling works',
  },
  {
    num: '05',
    title: 'External Encoder',
    desc: 'Connect OBS, Streamlabs, vMix, and Wirecast via RTMP, RTMPS, SRT, or WHIP.',
    icon: KeyRound,
    href: '/help/stream-with-obs',
    cta: 'How to set up OBS',
  },
  {
    num: '06',
    title: 'Unified Live Chat',
    desc: 'Read, search, pin, and moderate audience messages across platforms in one hub.',
    icon: MessageSquare,
    href: '/',
    cta: 'Try live chat free',
  },
  {
    num: '07',
    title: 'Analytics',
    desc: 'Track broadcasts, watch time, viewer counts, and destination delivery reliability.',
    icon: BarChart3,
    href: '/pricing',
    cta: 'Compare plans',
  },
  {
    num: '08',
    title: 'Stream Branding',
    desc: 'Customize logos, lower thirds, tickers, players, and branded watch pages.',
    icon: Palette,
    href: '/',
    cta: 'Create a watch page',
  },
];

const SHOWCASE_TABS = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    title: 'Unified Broadcast Command Center',
    summary: 'Quick-start checklist, Instant Studio link, storage/bandwidth meters, and upcoming streams in one view.',
    highlights: ['Instant Studio room ready on signup', 'Live storage & bandwidth tracking', 'One-click stream launch'],
  },
  {
    id: 'destinations',
    label: 'Destinations',
    title: 'Multi-Platform Social Relay',
    summary: 'Connect YouTube, Facebook, Twitch via OAuth or add Custom RTMP for Instagram, TikTok, LinkedIn, X, and Kick.',
    highlights: ['Encrypted token storage', 'Select multiple destinations per stream', 'Per-destination health status'],
  },
  {
    id: 'studio',
    label: 'Live Studio',
    title: 'Browser Studio with Scenes & Guests',
    summary: 'Switch layouts, share screens, invite remote guests via link, and overlay branded lower thirds.',
    highlights: ['WebRTC low-latency rooms', 'Screen share + layouts', 'Guest invite links'],
  },
  {
    id: 'library',
    label: 'Video Library',
    title: 'Cloud Video Storage & Watch Pages',
    summary: 'Direct cloud uploads via private Vercel Blob, hosted video embeds, and branded watch pages at /{slug}.',
    highlights: ['MP4, MOV & WebM support', 'Password & email gates', 'Ad-free embeddable players'],
  },
  {
    id: 'analytics',
    label: 'Analytics',
    title: 'Real-Time Broadcast & Viewer Metrics',
    summary: 'Monitor unique viewers, watch time, device/country breakdown, and destination delivery success rate.',
    highlights: ['7d / 30d / 90d filtering', 'Platform reliability breakdown', 'One-click CSV export'],
  },
];

const USE_CASES = [
  { title: 'Content Creators', desc: 'Go live across YouTube, Twitch, and social feeds without extra bandwidth.' },
  { title: 'YouTubers', desc: 'Schedule polished pre-recorded premieres and engage live chat simultaneously.' },
  { title: 'Churches & Ministries', desc: 'Stream weekly services to YouTube, Facebook, and your own branded watch page.' },
  { title: 'Podcasters', desc: 'Invite remote co-hosts into Instant Studio with clean audio and scene switching.' },
  { title: 'Educators', desc: 'Host interactive classes, embed replays, and gate course videos by email or password.' },
  { title: 'Businesses', desc: 'Run product launches, town halls, and webinars directly on your custom watch page.' },
  { title: 'Marketing Agencies', desc: 'Manage client workspaces, team roles, and multi-channel campaign broadcasts.' },
  { title: 'Event Organizers', desc: 'Relay conferences via OBS/vMix SRT or RTMP to global audiences at 1080p.' },
];

const PLANS = [
  {
    code: 'free',
    name: 'Free',
    month: 0,
    year: 0,
    desc: 'Test multistreaming & studio workflows',
    features: ['2 simultaneous destinations', '720p HD output', '1 GB cloud storage', '15 min pre-recorded max', 'Branded Watch Pages'],
  },
  {
    code: 'basic',
    name: 'Basic',
    month: 15,
    year: 144,
    desc: 'For solo creators growing weekly',
    features: ['5 simultaneous destinations', '720p HD + RTMP/SRT/WHIP', '5 GB cloud storage', '60 min pre-recorded max', 'Video hosting & analytics'],
  },
  {
    code: 'standard',
    name: 'Standard',
    month: 39,
    year: 374,
    recommended: true,
    desc: 'Full 1080p multistreaming & team tools',
    features: ['10 simultaneous destinations', '1080p Full HD output', '20 GB cloud storage', '4 team seats · 10 guests', 'Collections, gates & phone cam'],
  },
  {
    code: 'professional',
    name: 'Professional',
    month: 49,
    year: 470,
    desc: 'Pro production, playlists & monetization',
    features: ['30 simultaneous destinations', '1080p Full HD · 5 stream keys', '50 GB cloud storage', '6 team seats · 12 guests', 'Tickets, PPV & studio RTMP'],
  },
  {
    code: 'enterprise',
    name: 'Enterprise',
    month: 99,
    year: 950,
    desc: 'High-volume broadcasting & 24/7 streams',
    features: ['50 simultaneous destinations', '1080p Full HD · 10 stream keys', '150 GB cloud storage', '10 team seats · 16 guests', 'Backup keys & 24/7 looping'],
  },
];

export function LandingSections({
  faqs,
  contactEmail,
}: {
  faqs: Array<{ q: string; a: string }>;
  contactEmail: string | null;
}) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [showcaseTab, setShowcaseTab] = useState('dashboard');
  const [billingPeriod, setBillingPeriod] = useState<'month' | 'year'>('month');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterDone, setNewsletterDone] = useState(false);

  const activeShowcase =
    SHOWCASE_TABS.find((t) => t.id === showcaseTab) ?? SHOWCASE_TABS[0]!;

  return (
    <div className="bg-white text-[#3a3a3a]">
      {/* 4. Social Media Integration Ecosystem */}
      <section className="mx-auto max-w-[1400px] px-4 py-20 sm:px-8">
        <div className="text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#eeeeee] bg-[#f8f8f8] px-4 py-1.5 text-xs font-semibold text-[#4063f4]">
            Connected Ecosystem
          </span>
          <h2 className="mt-4 font-[family-name:var(--font-heading)] text-3xl font-extrabold leading-[1.11] tracking-[-0.02em] text-[#222222] sm:text-[36px]">
            One connection. Endless reach.
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-base text-[#707070]">
            Send a single feed from Cast Wave Live and distribute it simultaneously via native OAuth
            and standard RTMP/SRT/WHIP endpoints.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {PLATFORMS.map((p) => (
            <motion.div
              key={p.name}
              whileHover={prefersReducedMotion ? undefined : { y: -3 }}
              className="rounded-2xl border border-[#eeeeee] bg-white p-5 shadow-[var(--shadow-2)] transition hover:border-[#4063f4]/30 hover:shadow-[var(--shadow-5)]"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-bold text-[#222222]">{p.name}</p>
                <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${p.accent}`}>
                  {p.mode}
                </span>
              </div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* 5. Product Features (01 - 08) */}
      <section id="features" className="mx-auto max-w-[1400px] px-4 py-20 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#4063f4]">
              Platform Capabilities
            </p>
            <h2 className="mt-2 font-[family-name:var(--font-heading)] text-3xl font-extrabold leading-[1.11] tracking-[-0.02em] text-[#222222] sm:text-[36px]">
              Built for Effortless Multistreaming
            </h2>
          </div>
          <Link
            href="/help"
            className="link inline-flex items-center gap-1.5 text-sm font-semibold text-[#4063f4]"
          >
            <span>Read the guides</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <div
                key={f.num}
                className="group flex flex-col justify-between rounded-2xl border border-[#eeeeee] bg-white p-6 shadow-[var(--shadow-2)] transition hover:border-[#4063f4]/30 hover:shadow-[var(--shadow-5)]"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#4063f4]/10 text-[#4063f4]">
                      <Icon className="h-5 w-5" strokeWidth={1.75} />
                    </span>
                    <span className="font-mono text-xs font-semibold text-[#707070]">{f.num}</span>
                  </div>
                  <h3 className="font-[family-name:var(--font-heading)] text-lg font-bold text-[#222222]">{f.title}</h3>
                  <p className="text-sm leading-relaxed text-[#707070]">{f.desc}</p>
                </div>
                <Link
                  href={f.href}
                  className="mt-5 inline-flex items-center gap-1 text-xs font-semibold text-[#4063f4] transition group-hover:text-[rgb(64,158,255)]"
                >
                  <span>{f.cta}</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </div>
            );
          })}
        </div>
      </section>

      {/* 6. How It Works — Three Simple Steps */}
      <section className="mx-auto max-w-[1400px] px-4 py-20 sm:px-8">
        <div className="rounded-3xl border border-[#eeeeee] bg-[#f8f8f8] px-6 py-14 sm:px-10">
          <div className="text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#4063f4]">
              How It Works
            </p>
            <h2 className="mt-2 font-[family-name:var(--font-heading)] text-3xl font-extrabold leading-[1.11] tracking-[-0.02em] text-[#222222] sm:text-[36px]">
              Live Everywhere in Three Steps
            </h2>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {[
              {
                step: '01 — CONNECT',
                title: 'Connect your destinations',
                desc: 'Authorize YouTube, Facebook, Twitch, or add Custom RTMP keys for Instagram, TikTok, LinkedIn, X, and Kick.',
              },
              {
                step: '02 — CREATE',
                title: 'Choose how to broadcast',
                desc: 'Open Instant Studio, connect OBS/Streamlabs/vMix, or upload a pre-recorded video to schedule ahead.',
              },
              {
                step: '03 — BROADCAST',
                title: 'Go live across every channel',
                desc: 'Cast Wave Live relays your single stream simultaneously and tracks live chat, watch pages, and analytics.',
              },
            ].map((item) => (
              <div
                key={item.step}
                className="rounded-2xl border border-[#eeeeee] bg-white p-6 shadow-[var(--shadow-2)]"
              >
                <span className="font-mono text-xs font-semibold text-[#4063f4]">{item.step}</span>
                <h3 className="mt-3 font-[family-name:var(--font-heading)] text-xl font-bold text-[#222222]">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#707070]">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. Interactive Product Showcase */}
      <section id="showcase" className="mx-auto max-w-[1400px] px-4 py-20 sm:px-8">
        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#4063f4]">
            Interactive Product Tour
          </p>
          <h2 className="mt-2 font-[family-name:var(--font-heading)] text-3xl font-extrabold leading-[1.11] tracking-[-0.02em] text-[#222222] sm:text-[36px]">
            Explore the Cast Wave Live Workspace
          </h2>
        </div>

        <div className="mt-8 flex justify-center overflow-x-auto pb-2">
          <GlassTabs
            variant="light"
            value={showcaseTab}
            onChange={setShowcaseTab}
            options={SHOWCASE_TABS.map((t) => ({ id: t.id, label: t.label }))}
          />
        </div>

        <div className="mt-6 grid items-center gap-8 rounded-3xl border border-[#eeeeee] bg-[#f8f8f8] p-6 shadow-[var(--shadow-5)] sm:p-10 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#eeeeee] bg-white px-3.5 py-1 text-xs font-semibold text-[#4063f4] shadow-[var(--shadow-2)]">
              <Sparkles className="h-3.5 w-3.5" /> {activeShowcase.label}
            </span>
            <h3 className="font-[family-name:var(--font-heading)] text-2xl font-bold leading-[1.33] text-[#222222]">{activeShowcase.title}</h3>
            <p className="text-base text-[#707070]">{activeShowcase.summary}</p>
            <ul className="space-y-2.5 pt-1 text-sm text-[#3a3a3a]">
              {activeShowcase.highlights.map((h) => (
                <li key={h} className="flex items-center gap-2.5">
                  <Check className="h-4 w-4 text-[#4063f4]" />
                  <span>{h}</span>
                </li>
              ))}
            </ul>
            <div className="pt-2">
              <Link
                href="/"
                className="btn btn-primary h-11 px-6 text-sm"
              >
                <span>Try {activeShowcase.label} Free</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <div className="rounded-2xl border border-[#eeeeee] bg-white p-6 shadow-[var(--shadow-2)] lg:col-span-7">
            <div className="flex items-center justify-between border-b border-[#eeeeee] pb-3 text-xs text-[#707070]">
              <span className="font-mono font-medium text-[#4063f4]">castwave.tech / {activeShowcase.id}</span>
              <span className="inline-flex items-center gap-1.5 font-medium text-emerald-600">
                <span className="h-2 w-2 rounded-full bg-emerald-500" /> Ready
              </span>
            </div>
            <div className="mt-5 grid gap-3.5 sm:grid-cols-2">
              {activeShowcase.highlights.map((h, i) => (
                <div
                  key={h}
                  className="rounded-xl border border-[#eeeeee] bg-[#f8f8f8] p-4"
                >
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#707070]">
                    Module 0{i + 1}
                  </p>
                  <p className="mt-1 text-sm font-semibold text-[#222222]">{h}</p>
                </div>
              ))}
              <div className="rounded-xl border border-[#4063f4]/25 bg-[#4063f4]/5 p-4">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#4063f4]">
                  Cloud Relay
                </p>
                <p className="mt-1 text-sm font-semibold text-[#222222]">
                  Protected &amp; Workspace-Scoped
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 8. Use Cases */}
      <section id="solutions" className="mx-auto max-w-[1400px] px-4 py-20 sm:px-8">
        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#4063f4]">
            Who It&apos;s For
          </p>
          <h2 className="mt-2 font-[family-name:var(--font-heading)] text-3xl font-extrabold leading-[1.11] tracking-[-0.02em] text-[#222222] sm:text-[36px]">
            Built for Every Voice &amp; Organization
          </h2>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {USE_CASES.map((u) => (
            <div
              key={u.title}
              className="rounded-2xl border border-[#eeeeee] bg-white p-6 shadow-[var(--shadow-2)] transition hover:border-[#4063f4]/30 hover:shadow-[var(--shadow-5)]"
            >
              <h3 className="font-[family-name:var(--font-heading)] text-base font-bold text-[#222222]">{u.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#707070]">{u.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 9. Pricing Section (Verified Plan Data) */}
      <section id="pricing" className="mx-auto max-w-[1400px] px-4 py-20 sm:px-8">
        <div className="flex flex-col items-center text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#4063f4]">
            Transparent Plans
          </p>
          <h2 className="mt-2 font-[family-name:var(--font-heading)] text-3xl font-extrabold leading-[1.11] tracking-[-0.02em] text-[#222222] sm:text-[36px]">
            Scale as Your Audience Grows
          </h2>
          <div className="mt-6">
            <GlassTabs
              variant="light"
              value={billingPeriod}
              onChange={(v) => setBillingPeriod(v as 'month' | 'year')}
              options={[
                { id: 'month', label: 'Monthly' },
                { id: 'year', label: 'Yearly (Save 20%)' },
              ]}
            />
          </div>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-5">
          {PLANS.map((plan) => {
            const displayPrice =
              billingPeriod === 'year' ? Math.round(plan.year / 12) : plan.month;
            return (
              <div
                key={plan.code}
                className={`flex flex-col justify-between rounded-2xl border p-6 ${
                  plan.recommended
                    ? 'border-[#4063f4] bg-white shadow-[var(--shadow-5)] ring-1 ring-[#4063f4]/20'
                    : 'border-[#eeeeee] bg-[#f8f8f8] shadow-[var(--shadow-2)]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-[family-name:var(--font-heading)] text-lg font-bold text-[#222222]">{plan.name}</h3>
                    {plan.recommended && (
                      <span className="rounded-full bg-[#4063f4]/10 px-2.5 py-0.5 text-[10px] font-semibold text-[#4063f4]">
                        Recommended
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-[#707070]">{plan.desc}</p>
                  <p className="mt-4 font-[family-name:var(--font-heading)] text-3xl font-extrabold text-[#222222]">
                    ${displayPrice}
                    <span className="text-xs font-normal text-[#707070]">/mo</span>
                  </p>
                  {billingPeriod === 'year' && plan.year > 0 && (
                    <p className="text-[11px] font-medium text-[#4063f4]">${plan.year} billed yearly</p>
                  )}

                  <ul className="mt-5 space-y-2.5 text-xs text-[#3a3a3a]">
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-start gap-2">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#4063f4]" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Link
                  href="/"
                  className={`mt-6 block rounded-full py-2.5 text-center text-xs font-semibold transition ${
                    plan.recommended
                      ? 'btn btn-primary w-full py-2.5 text-xs'
                      : 'btn btn-secondary w-full py-2.5 text-xs'
                  }`}
                >
                  {plan.month === 0 ? 'Start Free' : `Choose ${plan.name}`}
                </Link>
              </div>
            );
          })}
        </div>
      </section>

      {/* 10. Trust, Security & FAQ */}
      <section id="faq" className="mx-auto max-w-4xl px-4 py-20 sm:px-6">
        <div className="mb-12 grid gap-5 rounded-2xl border border-[#eeeeee] bg-[#f8f8f8] p-6 shadow-[var(--shadow-2)] sm:grid-cols-3">
          <div className="flex items-start gap-3">
            <ShieldCheck className="h-5 w-5 shrink-0 text-[#4063f4]" />
            <div>
              <p className="text-xs font-bold text-[#222222]">OAuth 2.0 + PKCE</p>
              <p className="mt-1 text-xs text-[#707070]">
                Encrypted credentials &amp; HttpOnly secure session cookies.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Layers className="h-5 w-5 shrink-0 text-[#4063f4]" />
            <div>
              <p className="text-xs font-bold text-[#222222]">Private Cloud Storage</p>
              <p className="mt-1 text-xs text-[#707070]">
                Short-lived signed playback tokens for gated videos.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Users className="h-5 w-5 shrink-0 text-[#4063f4]" />
            <div>
              <p className="text-xs font-bold text-[#222222]">Workspace RBAC</p>
              <p className="mt-1 text-xs text-[#707070]">
                Owner, Admin, and Co-host roles across every workspace.
              </p>
            </div>
          </div>
        </div>

        <h2 className="text-center font-[family-name:var(--font-heading)] text-3xl font-extrabold text-[#222222]">Frequently Asked Questions</h2>
        <div className="mt-8 space-y-3">
          {faqs.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div
                key={item.q}
                className="overflow-hidden rounded-2xl border border-[#eeeeee] bg-white shadow-[var(--shadow-2)]"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  aria-controls={`faq-answer-${idx}`}
                  className="flex w-full items-center justify-between gap-4 px-6 py-4 text-left text-sm font-semibold text-[#222222]"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-[#707070] transition-transform ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {/* Always rendered so crawlers can read closed answers */}
                <div
                  id={`faq-answer-${idx}`}
                  hidden={!isOpen}
                  className="border-t border-[#eeeeee] px-6 py-4 text-sm leading-relaxed text-[#707070]"
                >
                  {item.a}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 11. Final CTA Section */}
      <section className="relative overflow-hidden border-t border-[#eeeeee] bg-[#f8f8f8] px-4 py-24 text-center sm:px-8">
        <div className="mx-auto max-w-3xl space-y-5">
          <h2 className="font-[family-name:var(--font-heading)] text-3xl font-extrabold leading-[1.11] tracking-[-0.02em] text-[#222222] sm:text-5xl">
            Your content deserves to be everywhere.
          </h2>
          <p className="text-base text-[#707070]">
            Take control of your broadcasts. Connect your audience. Grow your reach with Cast Wave Live.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
            <Link
              href="/"
              className="btn btn-primary h-12 px-7 text-base font-semibold"
            >
              <span>Start Streaming Free</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href="#features"
              className="btn btn-secondary h-12 px-8 text-base font-medium"
            >
              Explore Features
            </a>
          </div>
        </div>
      </section>

      {/* 12. Multi-Column Footer */}
      <footer className="border-t border-[#eeeeee] bg-white px-4 py-16 sm:px-8">
        <div className="mx-auto grid max-w-[1400px] gap-10 md:grid-cols-12">
          <div className="space-y-4 md:col-span-4">
            <CastwaveLogo size={30} />
            <p className="text-sm leading-relaxed text-[#707070]">
              Less complexity. More creativity. One stream. Everywhere.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (newsletterEmail.trim()) {
                  setNewsletterDone(true);
                  setNewsletterEmail('');
                }
              }}
              className="flex gap-2"
            >
              <input
                type="email"
                required
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                placeholder="Product updates email"
                aria-label="Email for product updates"
                className="min-w-0 flex-1 rounded-full border border-[#eeeeee] bg-[#f8f8f8] px-4 py-2 text-xs text-[#222222] placeholder:text-[#707070]"
              />
              <button
                type="submit"
                className="btn btn-primary px-5 py-2 text-xs font-semibold"
              >
                {newsletterDone ? 'Joined' : 'Join'}
              </button>
            </form>
          </div>

          <div className="grid grid-cols-2 gap-8 text-xs sm:grid-cols-4 md:col-span-8">
            <div className="space-y-2.5">
              <p className="font-semibold text-[#222222]">Product</p>
              <ul className="space-y-2 text-[#707070]">
                <li><Link href="/help/multistream-to-youtube-facebook-twitch" className="link">Multistreaming</Link></li>
                <li><Link href="/help/browser-live-studio-with-guests" className="link">Live Studio</Link></li>
                <li><Link href="/help/schedule-pre-recorded-live-stream" className="link">Pre-recorded</Link></li>
                <li><Link href="/help/stream-with-obs" className="link">OBS &amp; Encoders</Link></li>
              </ul>
            </div>
            <div className="space-y-2.5">
              <p className="font-semibold text-[#222222]">Solutions</p>
              <ul className="space-y-2 text-[#707070]">
                <li><a href="#solutions" className="link">Creators</a></li>
                <li><a href="#solutions" className="link">Businesses</a></li>
                <li><a href="#solutions" className="link">Churches</a></li>
                <li><a href="#solutions" className="link">Educators</a></li>
              </ul>
            </div>
            <div className="space-y-2.5">
              <p className="font-semibold text-[#222222]">Resources</p>
              <ul className="space-y-2 text-[#707070]">
                <li><Link href="/help" className="link">Help Center</Link></li>
                <li><a href="#faq" className="link">FAQ</a></li>
              </ul>
            </div>
            <div className="space-y-2.5">
              <p className="font-semibold text-[#222222]">Company</p>
              <ul className="space-y-2 text-[#707070]">
                <li><Link href="/about" className="link">About</Link></li>
                {contactEmail && (
                  <>
                    <li><Link href="/contact" className="link">Contact</Link></li>
                    <li><a href={`mailto:${contactEmail}`} className="link">Email support</a></li>
                  </>
                )}
                <li><Link href="/pricing" className="link">Pricing</Link></li>
                <li><Link href="/privacy" className="link">Privacy Policy</Link></li>
                <li><Link href="/terms" className="link">Terms of Service</Link></li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mx-auto mt-10 flex max-w-[1400px] flex-wrap items-center justify-between gap-4 border-t border-[#eeeeee] pt-6 text-xs text-[#707070]">
          <p>© {new Date().getFullYear()} Cast Wave Live. All rights reserved.</p>
          <p className="inline-flex items-center gap-1.5">
            <Tv className="h-3.5 w-3.5 text-[#4063f4]" />
            <span>castwave.tech</span>
          </p>
        </div>
      </footer>
    </div>
  );
}
