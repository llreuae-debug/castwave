import type { Metadata } from 'next';
import { APP_NAME } from '@/config/brand';
import { CastwaveNav } from '@/components/castwave-nav';
import { CastwaveHero } from '@/components/castwave-hero';
import { LandingSections } from '@/components/landing-sections';
import { JsonLd } from '@/components/json-ld';

export const metadata: Metadata = {
  title: `${APP_NAME} — Go Live Everywhere. All at Once.`,
  description:
    'One stream. Every platform. Zero complexity. Broadcast live, schedule pre-recorded videos, and reach YouTube, Facebook, Twitch, and Custom RTMP from Cast Wave Live.',
  alternates: { canonical: '/landing' },
  openGraph: {
    title: `${APP_NAME} — Go Live Everywhere. All at Once.`,
    description:
      'Broadcast live, schedule videos, and reach your audience across multiple social platforms from one powerful streaming platform.',
    url: '/landing',
  },
};

const FAQ_ITEMS = [
  {
    q: 'What is Cast Wave Live?',
    a: 'Cast Wave Live is a cloud multistreaming platform that receives one video feed—from our Instant Live Studio, an external encoder like OBS Studio, or an uploaded pre-recorded video—and relays it simultaneously to multiple streaming destinations.',
  },
  {
    q: 'Which streaming platforms does Cast Wave Live support?',
    a: 'Cast Wave Live connects via OAuth to YouTube, Facebook Pages, and Twitch, and supports any other platform (such as Instagram, TikTok, LinkedIn, X, Kick, or self-hosted servers) using Custom RTMP or RTMPS.',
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
    a: 'Yes. Upload an MP4, MOV, or WebM video, pick your destinations, choose a timezone-aware date and time (up to 60 days ahead), and Cast Wave Live starts and ends the broadcast automatically.',
  },
];

export default function LandingPage() {
  const appUrl = process.env.APP_URL || 'https://castwave.tech';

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
    <div className="min-h-screen bg-[#030612] text-white">
      <JsonLd data={softwareSchema} />
      <JsonLd data={faqSchema} />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-white focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-slate-950"
      >
        Skip to main content
      </a>

      <CastwaveNav />

      <main id="main-content">
        <CastwaveHero />
        <LandingSections faqs={FAQ_ITEMS} />
      </main>
    </div>
  );
}
