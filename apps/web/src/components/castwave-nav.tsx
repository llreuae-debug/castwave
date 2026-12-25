'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, Menu, X } from 'lucide-react';
import { CastwaveLogo } from '@/components/castwave-logo';

const PRODUCT_LINKS = [
  { label: 'Multistreaming', href: '/help/multistream-to-youtube-facebook-twitch', desc: 'Broadcast to all channels simultaneously' },
  { label: 'Instant Live Studio', href: '/help/browser-live-studio-with-guests', desc: 'Browser studio with guests & scenes' },
  { label: 'Pre-recorded Streaming', href: '/help/schedule-pre-recorded-live-stream', desc: 'Upload MP4/MOV/WebM & stream as live' },
  { label: 'Watch Pages & Hosting', href: '#showcase', desc: 'Ad-free branded watch pages & embeds' },
];

export function CastwaveNav() {
  const [scrolled, setScrolled] = useState(false);
  const [productOpen, setProductOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header
      className={`sticky top-0 z-50 transition-all duration-200 ${
        scrolled
          ? 'border-b border-white/10 bg-[#050708]/85 backdrop-blur-xl shadow-[0_8px_32px_rgba(0,0,0,0.45)]'
          : 'bg-[#050708]/90 backdrop-blur-md'
      }`}
    >
      <div className="mx-auto flex max-w-[1400px] items-center justify-between px-4 py-4 sm:px-8">
        <Link href="/landing" className="shrink-0">
          <CastwaveLogo size={32} />
        </Link>

        <nav className="hidden items-center gap-8 text-sm font-medium text-white/70 lg:flex" aria-label="Primary">
          <div
            className="relative"
            onMouseEnter={() => setProductOpen(true)}
            onMouseLeave={() => setProductOpen(false)}
          >
            <button
              type="button"
              onClick={() => setProductOpen((v) => !v)}
              aria-expanded={productOpen}
              className="inline-flex items-center gap-1 py-1.5 transition hover:text-[#6ee7b7]"
            >
              <span>Product</span>
              <ChevronDown className={`h-3.5 w-3.5 transition-transform ${productOpen ? 'rotate-180' : ''}`} />
            </button>
            {productOpen && (
              <div className="absolute left-0 top-full pt-2">
                <div className="w-72 rounded-2xl border border-white/10 bg-[#0d1215]/95 p-2 shadow-[var(--shadow-5)] backdrop-blur-xl">
                  {PRODUCT_LINKS.map((item) => (
                    <Link
                      key={item.label}
                      href={item.href}
                      onClick={() => setProductOpen(false)}
                      className="block rounded-xl px-3.5 py-2.5 transition hover:bg-white/[0.06]"
                    >
                      <p className="text-xs font-semibold text-white">{item.label}</p>
                      <p className="mt-0.5 text-[11px] text-white/60">{item.desc}</p>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>

          <a href="#features" className="py-1.5 transition hover:text-[#6ee7b7]">
            Features
          </a>
          <a href="#solutions" className="py-1.5 transition hover:text-[#6ee7b7]">
            Solutions
          </a>
          <Link href="/pricing" className="py-1.5 transition hover:text-[#6ee7b7]">
            Pricing
          </Link>
          <Link href="/help" className="py-1.5 transition hover:text-[#6ee7b7]">
            Help
          </Link>
        </nav>

        <div className="hidden items-center gap-3 lg:flex">
          <Link
            href="/"
            className="btn btn-primary h-10 px-6 text-sm"
          >
            Open Studio
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={mobileOpen}
          className="rounded-xl border border-white/10 bg-white/[0.05] p-2 text-white lg:hidden"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-white/10 bg-[#050708]/95 px-4 py-4 backdrop-blur-xl lg:hidden">
          <nav className="flex flex-col gap-3 text-sm text-white/80">
            <a href="#features" onClick={() => setMobileOpen(false)} className="py-1">
              Product &amp; Features
            </a>
            <a href="#solutions" onClick={() => setMobileOpen(false)} className="py-1">
              Solutions
            </a>
            <Link href="/pricing" onClick={() => setMobileOpen(false)} className="py-1">
              Pricing
            </Link>
            <Link href="/help" onClick={() => setMobileOpen(false)} className="py-1">
              Help
            </Link>
            <div className="mt-2 border-t border-white/10 pt-3">
              <Link
                href="/"
                onClick={() => setMobileOpen(false)}
                className="btn btn-primary w-full py-2.5 text-center text-sm"
              >
                Open Studio
              </Link>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
