'use client';

import Link from 'next/link';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { ArrowRight, Radio, Sparkles, Wifi } from 'lucide-react';
import { useRef } from 'react';
import {
  IconCloud,
  SOCIAL_MEDIA_ICON_SLUGS,
} from '@/components/ui/interactive-icon-cloud';

const PARTICLES = [
  { left: '8%', top: '18%', size: 3, delay: 0, duration: 7 },
  { left: '22%', top: '72%', size: 2, delay: 1.2, duration: 9 },
  { left: '38%', top: '14%', size: 3, delay: 2.1, duration: 8 },
  { left: '54%', top: '82%', size: 2, delay: 0.6, duration: 10 },
  { left: '72%', top: '20%', size: 3, delay: 1.8, duration: 7.5 },
  { left: '88%', top: '64%', size: 2, delay: 0.9, duration: 8.5 },
  { left: '92%', top: '28%', size: 3, delay: 2.6, duration: 9.5 },
  { left: '14%', top: '48%', size: 2, delay: 1.5, duration: 11 },
];

export function CastwaveHero() {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const sectionRef = useRef<HTMLElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end start'],
  });

  const cloudY = useTransform(scrollYProgress, [0, 1], [0, prefersReducedMotion ? 0 : 48]);
  const glowScale = useTransform(scrollYProgress, [0, 1], [1, prefersReducedMotion ? 1 : 1.08]);

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: prefersReducedMotion ? 0 : 0.1,
        delayChildren: prefersReducedMotion ? 0 : 0.05,
      },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: prefersReducedMotion ? 0 : 18 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: prefersReducedMotion ? 0.01 : 0.55, ease: [0.22, 1, 0.36, 1] as const },
    },
  };

  return (
    <section
      ref={sectionRef}
      className="relative w-full overflow-x-clip bg-gradient-to-b from-[#030612] via-[#060b20] to-[#06251D]"
    >
      {/* Ambient midnight-blue, electric blue, purple & magenta lighting */}
      <motion.div
        style={{ scale: glowScale }}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="absolute -left-28 top-8 h-[420px] w-[420px] rounded-full bg-sky-500/20 blur-[120px]" />
        <div className="absolute right-0 top-12 h-[480px] w-[480px] rounded-full bg-purple-600/25 blur-[130px]" />
        <div className="absolute bottom-8 right-1/4 h-[360px] w-[360px] rounded-full bg-fuchsia-500/20 blur-[120px]" />

        {/* Subtle glowing wave lines */}
        <svg
          className="absolute inset-x-0 bottom-0 h-44 w-full opacity-35"
          viewBox="0 0 1440 220"
          fill="none"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="cw-wave-1" x1="0" y1="0" x2="1440" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#38bdf8" stopOpacity="0" />
              <stop offset="30%" stopColor="#38bdf8" stopOpacity="0.6" />
              <stop offset="65%" stopColor="#a855f7" stopOpacity="0.7" />
              <stop offset="100%" stopColor="#ec4899" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="cw-wave-2" x1="0" y1="0" x2="1440" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#ec4899" stopOpacity="0" />
              <stop offset="45%" stopColor="#6366f1" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path
            d="M0 150 C 260 80, 480 210, 740 130 C 980 60, 1200 175, 1440 110"
            stroke="url(#cw-wave-1)"
            strokeWidth="1.5"
          />
          <path
            d="M0 175 C 300 120, 560 220, 860 150 C 1100 95, 1280 185, 1440 140"
            stroke="url(#cw-wave-2)"
            strokeWidth="1"
          />
        </svg>

        {/* Subtle floating particles */}
        {!prefersReducedMotion &&
          PARTICLES.map((p, idx) => (
            <motion.span
              key={idx}
              className="absolute rounded-full bg-sky-300/60 shadow-[0_0_8px_rgba(56,189,248,0.8)]"
              style={{ left: p.left, top: p.top, width: p.size, height: p.size }}
              animate={{
                y: [0, -18, 0],
                opacity: [0.25, 0.85, 0.25],
              }}
              transition={{
                duration: p.duration,
                delay: p.delay,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
            />
          ))}
      </motion.div>

      <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-6 py-14 sm:py-16 lg:grid-cols-12 lg:gap-10 lg:py-24">
        {/* Left Column: Editorial Headline, Tagline, Description, CTAs & Trust */}
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="space-y-6 lg:col-span-6"
        >
          <motion.div variants={itemVariants}>
            <span className="inline-flex items-center gap-2 rounded-full border border-sky-400/25 bg-white/[0.05] px-4 py-1.5 text-xs font-medium text-sky-200 backdrop-blur-md">
              <span className="h-2 w-2 animate-pulse rounded-full bg-fuchsia-400 shadow-[0_0_8px_#e879f9]" />
              <span>Multistreaming Studio &amp; Cloud Relay</span>
            </span>
          </motion.div>

          <motion.div variants={itemVariants} className="space-y-3">
            <h1 className="text-4xl font-bold tracking-[-0.03em] text-white sm:text-5xl lg:text-6xl">
              Cast Wave{' '}
              <span className="bg-gradient-to-r from-sky-400 via-purple-400 to-fuchsia-400 bg-clip-text text-transparent">
                Live
              </span>
            </h1>
            <p className="text-lg font-medium tracking-[-0.01em] text-sky-200/95 sm:text-xl">
              Stream. Cast. Connect. Everywhere.
            </p>
          </motion.div>

          <motion.p
            variants={itemVariants}
            className="max-w-xl text-base leading-relaxed text-slate-300/90"
          >
            Go live from your browser studio, OBS encoder, or scheduled pre-recorded videos —
            Cast Wave Live relays your broadcast simultaneously to every major social and
            streaming platform with zero dropped frames.
          </motion.p>

          <motion.div
            variants={itemVariants}
            className="flex flex-wrap items-center gap-3.5 pt-2"
          >
            <motion.div whileHover={prefersReducedMotion ? undefined : { scale: 1.03 }} whileTap={{ scale: 0.98 }}>
              <Link
                href="/auth"
                className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-sky-500 via-indigo-500 to-fuchsia-500 px-7 py-3.5 text-sm font-semibold text-white shadow-[0_0_30px_rgba(99,102,241,0.45)] transition hover:shadow-[0_0_40px_rgba(217,70,239,0.55)]"
              >
                <span>Get Started</span>
                <ArrowRight className="h-4 w-4" strokeWidth={2} />
              </Link>
            </motion.div>

            <motion.div whileHover={prefersReducedMotion ? undefined : { scale: 1.03 }} whileTap={{ scale: 0.98 }}>
              <a
                href="#features"
                className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-6 py-3.5 text-sm font-medium text-white backdrop-blur-md transition hover:border-sky-400/40 hover:bg-white/[0.1]"
              >
                <Sparkles className="h-4 w-4 text-sky-300" strokeWidth={1.75} />
                <span>Explore Features</span>
              </a>
            </motion.div>
          </motion.div>

          {/* Trust & compatibility statement */}
          <motion.div
            variants={itemVariants}
            className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/10 pt-5 text-xs text-slate-400"
          >
            <span className="inline-flex items-center gap-1.5 text-slate-300">
              <Wifi className="h-3.5 w-3.5 text-sky-400" />
              18+ Social &amp; Streaming Platforms
            </span>
            <span>RTMP · SRT · WHIP · Browser Studio</span>
            <span>No downloads required</span>
          </motion.div>
        </motion.div>

        {/* Right Column: Interactive 3D Social Media Icon Cloud + Glassmorphism Elements */}
        <motion.div
          style={{ y: cloudY }}
          initial={{ opacity: 0, scale: prefersReducedMotion ? 1 : 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: prefersReducedMotion ? 0.01 : 0.75, ease: [0.22, 1, 0.36, 1] }}
          className="relative flex items-center justify-center lg:col-span-6"
        >
          {/* Ambient neon halo & orbital ring behind the 3D cloud */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-4 rounded-full bg-gradient-to-tr from-sky-500/20 via-purple-600/20 to-fuchsia-500/20 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute h-[86%] w-[86%] max-h-[430px] max-w-[430px] rounded-full border border-white/[0.08] bg-white/[0.02] shadow-[inset_0_0_60px_rgba(99,102,241,0.12)] backdrop-blur-[2px]"
          />

          {/* Interactive 3D Icon Cloud */}
          <div className="relative z-10 w-full max-w-[480px]">
            <IconCloud
              iconSlugs={SOCIAL_MEDIA_ICON_SLUGS}
              reducedMotion={prefersReducedMotion}
            />
          </div>

          {/* Floating Glassmorphism Badge — Top Left */}
          <motion.div
            animate={prefersReducedMotion ? undefined : { y: [0, -7, 0] }}
            transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut' }}
            className="pointer-events-none absolute left-0 top-4 z-20 hidden items-center gap-2.5 rounded-2xl border border-white/15 bg-[#091128]/75 px-3.5 py-2.5 shadow-xl backdrop-blur-md sm:flex"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-tr from-sky-500 to-fuchsia-500 text-white">
              <Radio className="h-4 w-4" />
            </span>
            <div>
              <p className="text-[11px] font-semibold text-white">Simultaneous Relay</p>
              <p className="text-[10px] text-sky-300/90">Drag cloud to rotate</p>
            </div>
          </motion.div>

          {/* Floating Glassmorphism Badge — Bottom Right */}
          <motion.div
            animate={prefersReducedMotion ? undefined : { y: [0, 7, 0] }}
            transition={{ duration: 6.2, repeat: Infinity, ease: 'easeInOut', delay: 0.6 }}
            className="pointer-events-none absolute bottom-4 right-0 z-20 hidden items-center gap-2 rounded-2xl border border-white/15 bg-[#091128]/75 px-3.5 py-2 shadow-xl backdrop-blur-md sm:flex"
          >
            <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
            <span className="text-[11px] font-medium text-slate-200">
              1080p60 · Low-Latency Cloud
            </span>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}
