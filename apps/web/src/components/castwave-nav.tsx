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
          ? 'border-b border-[#eeeeee] bg-white/85 backdrop-blur-md shadow-[var(--shadow-2)]'
          : 'bg-white/95 backdrop-blur-sm'
      }`}
    >
      <div className="mx-auto flex max-w-[1400px] items-center justify-between px-4 py-4 sm:px-8">
        <Link href="/landing" className="shrink-0">
          <CastwaveLogo size={32} />
        </Link>

        <nav className="hidden items-center gap-8 text-sm font-medium text-[#707070] lg:flex" aria-label="Primary">
          <div
            className="relative"
            onMouseEnter={() => setProductOpen(true)}
            onMouseLeave={() => setProductOpen(false)}
          >
            <button
              type="button"
              onClick={() => setProductOpen((v) => !v)}
              aria-expanded={productOpen}
              className="inline-flex items-center gap-1 py-1.5 transition hover:text-[#4063f4]"
            >
              <span>Product</span>
              <ChevronDown className={`h-3.5 w-3.5 transition-transform ${productOpen ? 'rotate-180' : ''}`} />
            </button>
            {productOpen && (
              <div className="absolute left-0 top-full pt-2">
                <div className="w-72 rounded-2xl border border-[#eeeeee] bg-white/95 p-2 shadow-[var(--shadow-5)] backdrop-blur-lg">
                  {PRODUCT_LINKS.map((item) => (
                    <Link
                      key={item.label}
                      href={item.href}
                      onClick={() => setProductOpen(false)}
                      className="block rounded-xl px-3.5 py-2.5 transition hover:bg-[#f8f8f8]"
                    >
                      <p className="text-xs font-semibold text-[#222222]">{item.label}</p>
                      <p className="mt-0.5 text-[11px] text-[#707070]">{item.desc}</p>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>

          <a href="#features" className="py-1.5 transition hover:text-[#4063f4]">
            Features
          </a>
          <a href="#solutions" className="py-1.5 transition hover:text-[#4063f4]">
            Solutions
          </a>
          <Link href="/pricing" className="py-1.5 transition hover:text-[#4063f4]">
            Pricing
          </Link>
          <Link href="/help" className="py-1.5 transition hover:text-[#4063f4]">
            Help
          </Link>
        </nav>

        <div className="hidden items-center gap-3 lg:flex">
          <Link
            href="/"
            className="btn btn-primary h-10 px-6 text-sm font-semibold"
          >
            Open Studio
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={mobileOpen}
          className="rounded-xl border border-[#eeeeee] bg-[#f8f8f8] p-2 text-[#222222] lg:hidden"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-[#eeeeee] bg-white/95 px-4 py-4 backdrop-blur-lg lg:hidden">
          <nav className="flex flex-col gap-3 text-sm text-[#3a3a3a]">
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
            <div className="mt-2 border-t border-[#eeeeee] pt-3">
              <Link
                href="/"
                onClick={() => setMobileOpen(false)}
                className="btn btn-primary w-full py-2.5 text-center text-sm font-semibold"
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
