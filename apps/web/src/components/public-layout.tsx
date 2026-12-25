import Link from 'next/link';
import { APP_NAME } from '@/config/brand';
import { CONTACT_EMAIL } from '@/config/contact';
import { HELP_GUIDES } from '@/config/help-guides';
import { CastwaveLogo } from '@/components/castwave-logo';

const SITE_LINKS = [
  { label: 'Home', href: '/landing' },
  { label: 'Pricing', href: '/pricing' },
  { label: 'Help Center', href: '/help' },
  { label: 'About', href: '/about' },
  ...(CONTACT_EMAIL ? [{ label: 'Contact', href: '/contact' }] : []),
  { label: 'Privacy Policy', href: '/privacy' },
  { label: 'Terms of Service', href: '/terms' },
];

export function PublicHeader() {
  return (
    <header className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 pb-10">
      <Link href="/landing" aria-label={`${APP_NAME} home`}>
        <CastwaveLogo size={32} />
      </Link>
      <nav aria-label="Primary" className="flex flex-wrap items-center gap-3 text-xs">
        <Link href="/pricing" className="hover:underline">Pricing</Link>
        <Link href="/help" className="hover:underline">Help</Link>
        <Link href="/" className="metal copper-pill px-5 py-2">Open Studio</Link>
      </nav>
    </header>
  );
}

export function PublicFooter() {
  return (
    <footer className="mx-auto mt-16 grid max-w-6xl gap-8 border-t border-border pt-8 text-xs text-muted-foreground sm:grid-cols-2">
      <nav aria-label="Guides">
        <p className="font-semibold text-foreground">Guides</p>
        <ul className="mt-3 space-y-2">
          {HELP_GUIDES.map((guide) => (
            <li key={guide.slug}>
              <Link href={`/help/${guide.slug}`} className="hover:underline">{guide.title}</Link>
            </li>
          ))}
        </ul>
      </nav>
      <nav aria-label="Site">
        <p className="font-semibold text-foreground">{APP_NAME}</p>
        <ul className="mt-3 space-y-2">
          {SITE_LINKS.map((link) => (
            <li key={link.href}>
              <Link href={link.href} className="hover:underline">{link.label}</Link>
            </li>
          ))}
        </ul>
      </nav>
    </footer>
  );
}
