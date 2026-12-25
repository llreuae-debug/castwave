import type { Metadata, Viewport } from 'next';
import { Inter, Plus_Jakarta_Sans } from 'next/font/google';
import { APP_NAME } from '@/config/brand';
import { CONTACT_EMAIL } from '@/config/contact';
import { ThemeProvider } from '@/components/theme-provider';
import { JsonLd } from '@/components/json-ld';
import { OG_IMAGE, ORGANIZATION_ID, SITE_URL } from '@/lib/seo';
import './globals.css';

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['500', '600', '700', '800'],
  variable: '--font-jakarta',
  display: 'swap',
});

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-inter',
  display: 'swap',
});

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#050708',
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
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
    images: [OG_IMAGE],
  },
  twitter: {
    card: 'summary_large_image',
    title: `${APP_NAME} — Stream Everywhere at Once`,
    description:
      'Multistream from browser studio, external encoders, or pre-recorded videos to every platform at once.',
    images: [OG_IMAGE.url],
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
    '@id': ORGANIZATION_ID,
    name: APP_NAME,
    alternateName: 'Castwave',
    url: `${SITE_URL}/landing`,
    logo: `${SITE_URL}/castwave-logo.png`,
    ...(CONTACT_EMAIL
      ? {
          email: CONTACT_EMAIL,
          contactPoint: {
            '@type': 'ContactPoint',
            contactType: 'customer support',
            email: CONTACT_EMAIL,
            url: `${SITE_URL}/contact`,
          },
        }
      : {}),
    description:
      'Cloud multistreaming SaaS for browser studio broadcasts, OBS/RTMP encoder relays, and scheduled pre-recorded streams.',
  };

  const siteSchema = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: APP_NAME,
    alternateName: 'Castwave',
    url: SITE_URL,
    publisher: { '@id': ORGANIZATION_ID },
  };

  return (
    <html
      lang="en"
      className={`${jakarta.variable} ${inter.variable} dark`}
      suppressHydrationWarning
    >
      <body>
        <JsonLd data={orgSchema} />
        <JsonLd data={siteSchema} />
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
