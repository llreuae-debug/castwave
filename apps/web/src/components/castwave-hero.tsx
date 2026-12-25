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
      className="relative w-full overflow-x-clip bg-[#050708] text-white"
    >
      {/* Emerald Dark Gradients ambient glow */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-24 top-8 h-[420px] w-[420px] rounded-full bg-emerald-500/15 blur-[130px]" />
        <div className="absolute right-0 top-10 h-[500px] w-[500px] rounded-full bg-emerald-400/12 blur-[140px]" />

        <svg
          className="absolute inset-x-0 bottom-0 h-44 w-full opacity-35"
          viewBox="0 0 1440 220"
          fill="none"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="cw-hero-wave" x1="0" y1="0" x2="1440" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#6ee7b7" stopOpacity="0" />
              <stop offset="40%" stopColor="#34d399" stopOpacity="0.45" />
              <stop offset="70%" stopColor="#16a34a" stopOpacity="0.4" />
              <stop offset="100%" stopColor="#14532d" stopOpacity="0" />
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
              className="absolute rounded-full bg-emerald-400/50 shadow-[0_0_8px_rgba(52,211,153,0.65)]"
              style={{ left: p.left, top: p.top, width: p.size, height: p.size }}
              animate={{ y: [0, -16, 0], opacity: [0.2, 0.75, 0.2] }}
              transition={{ duration: p.duration, delay: p.delay, repeat: Infinity, ease: 'easeInOut' }}
            />
          ))}
      </div>

      <div className="relative mx-auto grid min-h-[762px] max-w-[1400px] items-center gap-12 px-4 pb-20 pt-16 sm:px-8 lg:grid-cols-12 lg:gap-12 lg:pb-24 lg:pt-28">
        {/* Left Column */}
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="space-y-6 lg:col-span-6"
        >
          <motion.div variants={itemVariants}>
            <span className="eyebrow-tracked inline-flex items-center gap-2.5 text-white/70">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
              <span>Cast Wave Live · Cloud Multistreaming</span>
            </span>
          </motion.div>

          <motion.div variants={itemVariants} className="space-y-4">
            <h1 className="font-[family-name:var(--font-heading)] text-5xl font-extrabold leading-[0.94] tracking-[-0.04em] sm:text-7xl lg:text-[84px]">
              <span className="text-gradient-emerald block">Go live</span>
              <span className="block text-white">everywhere.</span>
            </h1>
            <p className="eyebrow-tracked pt-1 text-white/75">
              One stream &nbsp;·&nbsp; Every platform &nbsp;·&nbsp; Zero complexity
            </p>
          </motion.div>

          <motion.p
            variants={itemVariants}
            className="max-w-xl text-base leading-relaxed text-white/65"
          >
            Broadcast live, schedule videos, and reach your audience across multiple social
            platforms from one powerful streaming platform.
          </motion.p>

          <motion.div variants={itemVariants} className="flex flex-wrap items-center gap-4 pt-2">
            <motion.div whileHover={prefersReducedMotion ? undefined : { scale: 1.02 }} whileTap={{ scale: 0.98 }}>
              <Link
                href="/"
                className="btn btn-primary h-12 px-7 text-base"
              >
                <span>Start Streaming Free</span>
                <ArrowRight className="h-4 w-4" strokeWidth={2} />
              </Link>
            </motion.div>

            <motion.div whileHover={prefersReducedMotion ? undefined : { scale: 1.02 }} whileTap={{ scale: 0.98 }}>
              <a
                href="#showcase"
                className="btn btn-secondary h-12 px-8 text-base"
              >
                <Play className="h-3.5 w-3.5 text-emerald-400" />
                <span>Explore Platform</span>
              </a>
            </motion.div>
          </motion.div>

          <motion.div
            variants={itemVariants}
            className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/10 pt-5 text-xs text-white/60"
          >
            <span className="inline-flex items-center gap-1.5 font-medium text-white/80">
              <Wifi className="h-3.5 w-3.5 text-emerald-400" />
              Connect your channels. Create your stream. Broadcast everywhere.
            </span>
          </motion.div>
        </motion.div>

        {/* Right Column: Interactive 3D Social Cloud + Central Cast Wave Live Control Panel */}
        <motion.div
          style={{ y: visualY }}
          initial={{ opacity: 0, scale: prefersReducedMotion ? 1 : 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: prefersReducedMotion ? 0.01 : 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="relative flex flex-col items-center justify-center lg:col-span-6"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-6 rounded-full bg-gradient-to-tr from-emerald-500/20 via-emerald-400/10 to-teal-500/15 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute h-[84%] w-[84%] max-h-[430px] max-w-[430px] rounded-full border border-white/10 bg-white/[0.02]"
          />

          <div className="relative z-10 w-full max-w-[460px]">
            <IconCloud iconSlugs={SOCIAL_MEDIA_ICON_SLUGS} reducedMotion={prefersReducedMotion} />
          </div>

          {/* Floating Central Streaming Control Panel */}
          <motion.div
            animate={prefersReducedMotion ? undefined : { y: [0, -6, 0] }}
            transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut' }}
            className="relative z-20 -mt-6 w-full max-w-sm rounded-3xl border border-white/12 bg-[#0d1215]/90 p-4 shadow-[var(--shadow-5)] backdrop-blur-xl"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="metal flex h-9 w-9 items-center justify-center rounded-xl text-[#03150d]">
                  <Radio className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-xs font-semibold text-white">Cast Wave Live Cloud Relay</p>
                  <p className="text-[11px] text-white/60">One ingest → simultaneous fan-out</p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-red-500/15 px-2.5 py-1 text-[10px] font-semibold text-red-400 ring-1 ring-red-400/30">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-400" />
                LIVE
              </span>
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2.5 text-[11px] text-white/65">
              <span className="inline-flex items-center gap-1.5">
                <Signal className="h-3.5 w-3.5 text-emerald-400" />
                1080p60 · RTMP / SRT / WHIP
              </span>
              <span className="font-medium text-emerald-300">Drag 3D cloud ↑</span>
            </div>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}
