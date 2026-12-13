import type { Metadata, Viewport } from 'next';
import { APP_NAME } from '@/config/brand';
import { ThemeProvider } from '@/components/theme-provider';
import { JsonLd } from '@/components/json-ld';
import './globals.css';

const appUrl = process.env.APP_URL || 'http://localhost:3000';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#06251D',
};

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: {
    default: `${APP_NAME} — Multistreaming Studio, Encoder Relay & Scheduler`,
    template: `%s | ${APP_NAME}`,
  },
  description:
    'Stream live or schedule pre-recorded videos simultaneously to YouTube, Facebook Pages, Twitch, and Custom RTMP destinations from one cloud relay.',
  applicationName: APP_NAME,
  keywords: [
    'multistreaming',
    'live streaming studio',
    'pre-recorded live stream',
    'RTMP relay',
    'OBS multistream',
    'YouTube Facebook Twitch multistream',
  ],
  openGraph: {
    type: 'website',
    siteName: APP_NAME,
    title: `${APP_NAME} — Stream Everywhere at Once`,
    description:
      'Browser studio, OBS RTMP/SRT/WHIP ingest, and scheduled pre-recorded multistreaming to YouTube, Facebook, Twitch, and Custom RTMP.',
    url: '/landing',
    images: [{ url: '/castwave-logo.png', width: 640, height: 618, alt: `${APP_NAME} Live` }],
  },
  twitter: {
    card: 'summary_large_image',
    title: `${APP_NAME} — Stream Everywhere at Once`,
    description:
      'Multistream from browser studio, external encoders, or pre-recorded videos to every platform at once.',
    images: ['/castwave-logo.png'],
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const orgSchema = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: APP_NAME,
    url: appUrl,
    logo: `${appUrl}/castwave-logo.png`,
    description:
      'Cloud multistreaming SaaS for browser studio broadcasts, OBS/RTMP encoder relays, and scheduled pre-recorded streams.',
  };

  const siteSchema = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: APP_NAME,
    url: appUrl,
  };

  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body>
        <JsonLd data={orgSchema} />
        <JsonLd data={siteSchema} />
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
