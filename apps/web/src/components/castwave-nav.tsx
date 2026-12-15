'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, Menu, X } from 'lucide-react';
import { CastwaveLogo } from '@/components/castwave-logo';

const PRODUCT_LINKS = [
  { label: 'Multistreaming', href: '#features', desc: 'Broadcast to all channels simultaneously' },
  { label: 'Instant Live Studio', href: '#showcase', desc: 'Browser studio with guests & scenes' },
  { label: 'Pre-recorded Streaming', href: '#features', desc: 'Upload MP4/MOV/WebM & stream as live' },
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
      className={`sticky top-0 z-50 transition-all duration-300 ${
        scrolled
          ? 'border-b border-white/10 bg-[#040714]/80 backdrop-blur-xl shadow-[0_8px_32px_rgba(0,0,0,0.35)]'
          : 'bg-[#030612]/90 backdrop-blur-md'
      }`}
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
        <Link href="/landing" className="shrink-0">
          <CastwaveLogo size={32} />
        </Link>

        <nav className="hidden items-center gap-7 text-sm text-slate-300 lg:flex" aria-label="Primary">
          <div
            className="relative"
            onMouseEnter={() => setProductOpen(true)}
            onMouseLeave={() => setProductOpen(false)}
          >
            <button
              type="button"
              onClick={() => setProductOpen((v) => !v)}
              aria-expanded={productOpen}
              className="inline-flex items-center gap-1 py-1.5 transition hover:text-white"
            >
              <span>Product</span>
              <ChevronDown className={`h-3.5 w-3.5 transition-transform ${productOpen ? 'rotate-180' : ''}`} />
            </button>
            {productOpen && (
              <div className="absolute left-0 top-full pt-2">
                <div className="w-72 rounded-2xl border border-white/15 bg-[#070d22]/95 p-2 shadow-2xl backdrop-blur-xl">
                  {PRODUCT_LINKS.map((item) => (
                    <a
                      key={item.label}
                      href={item.href}
                      onClick={() => setProductOpen(false)}
                      className="block rounded-xl px-3.5 py-2.5 transition hover:bg-white/[0.06]"
                    >
                      <p className="text-xs font-semibold text-white">{item.label}</p>
                      <p className="mt-0.5 text-[11px] text-slate-400">{item.desc}</p>
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>

          <a href="#features" className="py-1.5 transition hover:text-white">
            Features
          </a>
          <a href="#solutions" className="py-1.5 transition hover:text-white">
            Solutions
          </a>
          <Link href="/pricing" className="py-1.5 transition hover:text-white">
            Pricing
          </Link>
          <a href="#faq" className="py-1.5 transition hover:text-white">
            Resources
          </a>
        </nav>

        <div className="hidden items-center gap-3 lg:flex">
          <Link
            href="/auth"
            className="rounded-full border border-white/15 px-4 py-2 text-xs font-medium text-slate-200 transition hover:border-white/30 hover:text-white"
          >
            Log in
          </Link>
          <Link
            href="/auth"
            className="rounded-full bg-gradient-to-r from-sky-500 via-indigo-500 to-fuchsia-500 px-5 py-2 text-xs font-semibold text-white shadow-[0_0_24px_rgba(56,189,248,0.35)] transition hover:brightness-110"
          >
            Start Free
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={mobileOpen}
          className="rounded-xl border border-white/15 bg-white/[0.05] p-2 text-white lg:hidden"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-white/10 bg-[#040714]/95 px-4 py-4 backdrop-blur-xl lg:hidden">
          <nav className="flex flex-col gap-3 text-sm text-slate-200">
            <a href="#features" onClick={() => setMobileOpen(false)} className="py-1">
              Product &amp; Features
            </a>
            <a href="#solutions" onClick={() => setMobileOpen(false)} className="py-1">
              Solutions
            </a>
            <Link href="/pricing" onClick={() => setMobileOpen(false)} className="py-1">
              Pricing
            </Link>
            <a href="#faq" onClick={() => setMobileOpen(false)} className="py-1">
              Resources &amp; FAQ
            </a>
            <div className="mt-2 grid grid-cols-2 gap-2.5 border-t border-white/10 pt-3">
              <Link
                href="/auth"
                className="rounded-full border border-white/15 py-2.5 text-center text-xs font-medium text-white"
              >
                Log in
              </Link>
              <Link
                href="/auth"
                className="rounded-full bg-gradient-to-r from-sky-500 via-indigo-500 to-fuchsia-500 py-2.5 text-center text-xs font-semibold text-white"
              >
                Start Free
              </Link>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
