'use client';

import Link from 'next/link';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { ArrowRight, Play, Radio, Signal, Wifi } from 'lucide-react';
import { useRef } from 'react';
import {
  IconCloud,
  SOCIAL_MEDIA_ICON_SLUGS,
} from '@/components/ui/interactive-icon-cloud';

const PARTICLES = [
  { left: '6%', top: '16%', size: 3, delay: 0, duration: 7 },
  { left: '19%', top: '76%', size: 2, delay: 1.2, duration: 9 },
  { left: '36%', top: '12%', size: 3, delay: 2.1, duration: 8 },
  { left: '52%', top: '84%', size: 2, delay: 0.6, duration: 10 },
  { left: '74%', top: '18%', size: 3, delay: 1.8, duration: 7.5 },
  { left: '89%', top: '66%', size: 2, delay: 0.9, duration: 8.5 },
  { left: '93%', top: '26%', size: 3, delay: 2.6, duration: 9.5 },
];

export function CastwaveHero() {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const sectionRef = useRef<HTMLElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end start'],
  });

  const visualY = useTransform(scrollYProgress, [0, 1], [0, prefersReducedMotion ? 0 : 42]);

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: prefersReducedMotion ? 0 : 0.09,
        delayChildren: prefersReducedMotion ? 0 : 0.05,
      },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: prefersReducedMotion ? 0 : 18 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: prefersReducedMotion ? 0.01 : 0.5, ease: [0.22, 1, 0.36, 1] as const },
    },
  };

  return (
    <section
      ref={sectionRef}
      className="relative w-full overflow-x-clip bg-gradient-to-b from-[#030612] via-[#060b20] to-[#06181a]"
    >
      {/* Ambient lighting & signal waves */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-24 top-8 h-[420px] w-[420px] rounded-full bg-sky-500/20 blur-[125px]" />
        <div className="absolute right-0 top-10 h-[500px] w-[500px] rounded-full bg-violet-600/25 blur-[135px]" />
        <div className="absolute bottom-6 right-1/4 h-[360px] w-[360px] rounded-full bg-fuchsia-500/15 blur-[125px]" />

        <svg
          className="absolute inset-x-0 bottom-0 h-44 w-full opacity-35"
          viewBox="0 0 1440 220"
          fill="none"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="cw-hero-wave" x1="0" y1="0" x2="1440" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#38bdf8" stopOpacity="0" />
              <stop offset="35%" stopColor="#38bdf8" stopOpacity="0.65" />
              <stop offset="68%" stopColor="#a855f7" stopOpacity="0.7" />
              <stop offset="100%" stopColor="#ec4899" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path
            d="M0 150 C 260 80, 480 210, 740 130 C 980 60, 1200 175, 1440 110"
            stroke="url(#cw-hero-wave)"
            strokeWidth="1.5"
          />
          <path
            d="M0 178 C 320 115, 580 218, 880 148 C 1120 90, 1280 185, 1440 138"
            stroke="url(#cw-hero-wave)"
            strokeOpacity="0.45"
            strokeWidth="1"
          />
        </svg>

        {!prefersReducedMotion &&
          PARTICLES.map((p, idx) => (
            <motion.span
              key={idx}
              className="absolute rounded-full bg-sky-300/60 shadow-[0_0_8px_rgba(56,189,248,0.8)]"
              style={{ left: p.left, top: p.top, width: p.size, height: p.size }}
              animate={{ y: [0, -16, 0], opacity: [0.25, 0.85, 0.25] }}
              transition={{ duration: p.duration, delay: p.delay, repeat: Infinity, ease: 'easeInOut' }}
            />
          ))}
      </div>

      <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 py-14 sm:px-6 sm:py-16 lg:grid-cols-12 lg:gap-10 lg:py-24">
        {/* Left Column */}
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="space-y-6 lg:col-span-6"
        >
          <motion.div variants={itemVariants}>
            <span className="inline-flex items-center gap-2 rounded-full border border-sky-400/25 bg-white/[0.05] px-4 py-1.5 text-xs font-medium text-sky-200 backdrop-blur-md">
              <span className="h-2 w-2 animate-pulse rounded-full bg-cyan-400 shadow-[0_0_8px_#22d3ee]" />
              <span>Cast Wave Live · Cloud Multistreaming</span>
            </span>
          </motion.div>

          <motion.div variants={itemVariants} className="space-y-3">
            <h1 className="text-4xl font-bold leading-[1.06] tracking-[-0.03em] text-white sm:text-5xl lg:text-[56px]">
              GO LIVE EVERYWHERE.{' '}
              <span className="block bg-gradient-to-r from-sky-400 via-violet-400 to-fuchsia-400 bg-clip-text text-transparent">
                ALL AT ONCE.
              </span>
            </h1>
            <p className="text-lg font-medium tracking-[-0.01em] text-sky-200/95 sm:text-xl">
              One stream. Every platform. Zero complexity.
            </p>
          </motion.div>

          <motion.p
            variants={itemVariants}
            className="max-w-xl text-base leading-relaxed text-slate-300/90"
          >
            Broadcast live, schedule videos, and reach your audience across multiple social
            platforms from one powerful streaming platform.
          </motion.p>

          <motion.div variants={itemVariants} className="flex flex-wrap items-center gap-3.5 pt-2">
            <motion.div whileHover={prefersReducedMotion ? undefined : { scale: 1.03 }} whileTap={{ scale: 0.98 }}>
              <Link
                href="/"
                className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-sky-500 via-indigo-500 to-fuchsia-500 px-7 py-3.5 text-sm font-semibold text-white shadow-[0_0_32px_rgba(99,102,241,0.45)] transition hover:shadow-[0_0_42px_rgba(217,70,239,0.55)]"
              >
                <span>Start Streaming Free</span>
                <ArrowRight className="h-4 w-4" strokeWidth={2} />
              </Link>
            </motion.div>

            <motion.div whileHover={prefersReducedMotion ? undefined : { scale: 1.03 }} whileTap={{ scale: 0.98 }}>
              <a
                href="#showcase"
                className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-6 py-3.5 text-sm font-medium text-white backdrop-blur-md transition hover:border-sky-400/40 hover:bg-white/[0.1]"
              >
                <Play className="h-3.5 w-3.5 text-sky-300" />
                <span>Explore Platform</span>
              </a>
            </motion.div>
          </motion.div>

          <motion.div
            variants={itemVariants}
            className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/10 pt-5 text-xs text-slate-400"
          >
            <span className="inline-flex items-center gap-1.5 text-slate-200">
              <Wifi className="h-3.5 w-3.5 text-cyan-400" />
              Connect your channels. Create your stream. Broadcast everywhere.
            </span>
          </motion.div>
        </motion.div>

        {/* Right Column: Interactive 3D Social Cloud + Central Cast Wave Live Control Panel */}
        <motion.div
          style={{ y: visualY }}
          initial={{ opacity: 0, scale: prefersReducedMotion ? 1 : 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: prefersReducedMotion ? 0.01 : 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="relative flex flex-col items-center justify-center lg:col-span-6"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-4 rounded-full bg-gradient-to-tr from-sky-500/20 via-violet-600/25 to-fuchsia-500/20 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute h-[84%] w-[84%] max-h-[430px] max-w-[430px] rounded-full border border-white/[0.09] bg-white/[0.02] shadow-[inset_0_0_60px_rgba(99,102,241,0.14)]"
          />

          <div className="relative z-10 w-full max-w-[460px]">
            <IconCloud iconSlugs={SOCIAL_MEDIA_ICON_SLUGS} reducedMotion={prefersReducedMotion} />
          </div>

          {/* Floating Central Streaming Control Panel */}
          <motion.div
            animate={prefersReducedMotion ? undefined : { y: [0, -6, 0] }}
            transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut' }}
            className="relative z-20 -mt-6 w-full max-w-sm rounded-2xl border border-white/15 bg-[#070d22]/85 p-4 shadow-2xl backdrop-blur-xl"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-tr from-sky-500 to-fuchsia-500 text-white">
                  <Radio className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-xs font-semibold text-white">Cast Wave Live Cloud Relay</p>
                  <p className="text-[11px] text-slate-400">One ingest → simultaneous fan-out</p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-red-500/20 px-2.5 py-1 text-[10px] font-semibold text-red-300 ring-1 ring-red-400/30">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-400" />
                LIVE
              </span>
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2.5 text-[11px] text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <Signal className="h-3.5 w-3.5 text-cyan-400" />
                1080p60 · RTMP / SRT / WHIP
              </span>
              <span className="text-sky-300">Drag 3D cloud ↑</span>
            </div>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}
