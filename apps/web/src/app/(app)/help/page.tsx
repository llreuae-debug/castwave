import type { Metadata } from 'next';
import Link from 'next/link';
import { Film, KeyRound, Lock, Radio, Video } from 'lucide-react';
import { APP_NAME } from '@/config/brand';

export const metadata: Metadata = {
  title: 'Help & Knowledge Base',
  description: `Guides and answers for pre-recorded streaming, OBS encoder setup, browser studio, and destinations in ${APP_NAME}.`,
};

const GUIDES = [
  {
    icon: Film,
    title: 'How to schedule a pre-recorded stream',
    body: 'Upload an MP4, MOV, or WebM video in My Content or Step 1 of the New Stream wizard. Select your destinations, choose a title and privacy setting, pick Now or Later with your IANA timezone, and click Schedule Broadcast.',
    href: '/streams/new',
    cta: 'Open Pre-recorded Wizard',
  },
  {
    icon: KeyRound,
    title: 'How to stream from OBS Studio or vMix',
    body: 'Open Stream Keys, copy your RTMP (or RTMPS/SRT/WHIP on paid plans) Server URL and Stream Key into OBS Settings → Stream. Once the signal indicator turns green, select your destinations and click Go Live.',
    href: '/stream-keys',
    cta: 'Open Stream Keys',
  },
  {
    icon: Video,
    title: 'How to host a Browser Studio show with guests',
    body: 'Enter Instant Studio or create a new Studio Room. Copy your Guest Join link from the Guests panel—guests join directly in their browser with no account required. Switch between 5 layouts and 16:9 or 9:16 portrait anytime.',
    href: '/studio',
    cta: 'Open Browser Studio',
  },
  {
    icon: Radio,
    title: 'How to connect YouTube, Facebook Pages, Twitch, or Custom RTMP',
    body: 'Go to Social Platforms and click Add Platform to authorize YouTube, Facebook Pages, or Twitch via OAuth, or click Add Custom RTMP to enter any custom ingest URL and stream key.',
    href: '/destinations',
    cta: 'Manage Destinations',
  },
  {
    icon: Lock,
    title: 'How Castwave secures credentials and workspace data',
    body: 'All OAuth tokens and RTMP stream keys are encrypted at rest with AES-256-GCM and are never returned to the browser. Every database query is scoped to your active workspace and role.',
    href: '/privacy',
    cta: 'Read Privacy Policy',
  },
];

export default function HelpPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="heading-display text-2xl sm:text-3xl">Help &amp; Documentation</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Direct answers and step-by-step guides for running broadcasts on {APP_NAME}.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {GUIDES.map((g) => {
          const Icon = g.icon;
          return (
            <article key={g.title} className="green-tile flex flex-col justify-between p-6">
              <div>
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-bg-deep text-copper-300">
                  <Icon className="h-5 w-5" strokeWidth={1.5} />
                </div>
                <h2 className="mt-4 text-base font-medium text-foreground">{g.title}</h2>
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{g.body}</p>
              </div>
              <div className="mt-5">
                <Link
                  href={g.href}
                  className="text-xs font-semibold text-copper-300 hover:text-copper-100 hover:underline"
                >
                  {g.cta} →
                </Link>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
