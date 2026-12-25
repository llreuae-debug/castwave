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
      className="relative w-full overflow-x-clip bg-white text-[#222222]"
    >
      {/* Subtle light-theme ambient blue wash */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-24 top-8 h-[420px] w-[420px] rounded-full bg-[#4063f4]/10 blur-[120px]" />
        <div className="absolute right-0 top-10 h-[500px] w-[500px] rounded-full bg-[#3e7bf6]/12 blur-[130px]" />

        <svg
          className="absolute inset-x-0 bottom-0 h-44 w-full opacity-40"
          viewBox="0 0 1440 220"
          fill="none"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="cw-hero-wave" x1="0" y1="0" x2="1440" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#4063f4" stopOpacity="0" />
              <stop offset="40%" stopColor="#4063f4" stopOpacity="0.28" />
              <stop offset="70%" stopColor="#3e7bf6" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#3e7bf6" stopOpacity="0" />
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
              className="absolute rounded-full bg-[#4063f4]/35"
              style={{ left: p.left, top: p.top, width: p.size, height: p.size }}
              animate={{ y: [0, -16, 0], opacity: [0.2, 0.65, 0.2] }}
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
            <span className="inline-flex items-center gap-2 rounded-full border border-[#eeeeee] bg-[#f8f8f8] px-4 py-1.5 text-xs font-medium text-[#3a3a3a] shadow-[var(--shadow-2)]">
              <span className="h-2 w-2 animate-pulse rounded-full bg-[#4063f4]" />
              <span>Cast Wave Live · Cloud Multistreaming</span>
            </span>
          </motion.div>

          <motion.div variants={itemVariants} className="space-y-4">
            <h1 className="font-[family-name:var(--font-heading)] text-4xl font-extrabold leading-[1.02] tracking-[-0.02em] text-[#222222] sm:text-6xl lg:text-[72px]">
              Go live everywhere.{' '}
              <span className="block text-[#4063f4]">
                All at once.
              </span>
            </h1>
            <p className="text-lg font-semibold text-[#3a3a3a] sm:text-xl">
              One stream. Every platform. Zero complexity.
            </p>
          </motion.div>

          <motion.p
            variants={itemVariants}
            className="max-w-xl text-base leading-relaxed text-[#707070]"
          >
            Broadcast live, schedule videos, and reach your audience across multiple social
            platforms from one powerful streaming platform.
          </motion.p>

          <motion.div variants={itemVariants} className="flex flex-wrap items-center gap-4 pt-2">
            <motion.div whileHover={prefersReducedMotion ? undefined : { scale: 1.02 }} whileTap={{ scale: 0.98 }}>
              <Link
                href="/"
                className="btn btn-primary h-12 px-7 text-base font-semibold"
              >
                <span>Start Streaming Free</span>
                <ArrowRight className="h-4 w-4" strokeWidth={2} />
              </Link>
            </motion.div>

            <motion.div whileHover={prefersReducedMotion ? undefined : { scale: 1.02 }} whileTap={{ scale: 0.98 }}>
              <a
                href="#showcase"
                className="btn btn-secondary h-12 px-8 text-base font-medium"
              >
                <Play className="h-3.5 w-3.5 text-[#4063f4]" />
                <span>Explore Platform</span>
              </a>
            </motion.div>
          </motion.div>

          <motion.div
            variants={itemVariants}
            className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[#eeeeee] pt-5 text-xs text-[#707070]"
          >
            <span className="inline-flex items-center gap-1.5 font-medium text-[#3a3a3a]">
              <Wifi className="h-3.5 w-3.5 text-[#4063f4]" />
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
            className="pointer-events-none absolute inset-6 rounded-full bg-gradient-to-tr from-[#4063f4]/12 via-[#3e7bf6]/10 to-sky-400/10 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute h-[84%] w-[84%] max-h-[430px] max-w-[430px] rounded-full border border-[#eeeeee] bg-[#f8f8f8]/70 shadow-[var(--shadow-2)]"
          />

          <div className="relative z-10 w-full max-w-[460px]">
            <IconCloud iconSlugs={SOCIAL_MEDIA_ICON_SLUGS} reducedMotion={prefersReducedMotion} />
          </div>

          {/* Floating Central Streaming Control Panel */}
          <motion.div
            animate={prefersReducedMotion ? undefined : { y: [0, -6, 0] }}
            transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut' }}
            className="relative z-20 -mt-6 w-full max-w-sm rounded-3xl border border-[#eeeeee] bg-white/90 p-4 shadow-[var(--shadow-5)] backdrop-blur-md"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#4063f4] text-white shadow-[var(--shadow-1)]">
                  <Radio className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-xs font-semibold text-[#222222]">Cast Wave Live Cloud Relay</p>
                  <p className="text-[11px] text-[#707070]">One ingest → simultaneous fan-out</p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-2.5 py-1 text-[10px] font-semibold text-red-600 ring-1 ring-red-200">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-500" />
                LIVE
              </span>
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-[#eeeeee] pt-2.5 text-[11px] text-[#707070]">
              <span className="inline-flex items-center gap-1.5">
                <Signal className="h-3.5 w-3.5 text-[#4063f4]" />
                1080p60 · RTMP / SRT / WHIP
              </span>
              <span className="font-medium text-[#4063f4]">Drag 3D cloud ↑</span>
            </div>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}
