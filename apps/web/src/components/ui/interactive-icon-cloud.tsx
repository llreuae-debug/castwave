'use client';

import { useEffect, useMemo, useState } from 'react';
import { useTheme } from 'next-themes';
import {
  Cloud,
  fetchSimpleIcons,
  ICloud,
  renderSimpleIcon,
  SimpleIcon,
} from 'react-icon-cloud';

export const SOCIAL_MEDIA_ICON_SLUGS = [
  'youtube',
  'youtubemusic',
  'instagram',
  'facebook',
  'tiktok',
  'x',
  'pinterest',
  'snapchat',
  'reddit',
  'twitch',
  'discord',
  'whatsapp',
  'telegram',
  'spotify',
  'vimeo',
  'dailymotion',
  'kick',
];

// LinkedIn was removed from simple-icons v14 CDN; include its vector inline so all 18 platforms render with zero 404s.
const LINKEDIN_ICON: SimpleIcon = {
  title: 'LinkedIn',
  slug: 'linkedin',
  hex: '0A66C2',
  path: 'M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z',
};

export const cloudProps: Omit<ICloud, 'children'> = {
  containerProps: {
    style: {
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      width: '100%',
      paddingTop: 12,
    },
  },
  options: {
    reverse: true,
    depth: 1,
    wheelZoom: false,
    imageScale: 2.1,
    activeCursor: 'grab',
    tooltip: 'native',
    initial: [0.07, -0.06],
    clickToFront: 500,
    tooltipDelay: 0,
    outlineColour: '#0000',
    maxSpeed: 0.04,
    minSpeed: 0.018,
    dragControl: true,
    pinchZoom: false,
  },
};

export const renderCustomIcon = (icon: SimpleIcon, theme: string) => {
  const bgHex = theme === 'light' ? '#f3f2ef' : '#050816';
  const fallbackHex = theme === 'light' ? '#1e293b' : '#e2e8f0';
  const minContrastRatio = theme === 'light' ? 1.2 : 2;
  const glowColor = icon.hex ? `#${icon.hex}` : '#38bdf8';

  return renderSimpleIcon({
    icon,
    bgHex,
    fallbackHex,
    minContrastRatio,
    size: 46,
    aProps: {
      href: undefined,
      target: undefined,
      rel: undefined,
      'aria-label': icon.title,
      title: icon.title,
      style: {
        filter: `drop-shadow(0 0 10px ${glowColor}66)`,
      },
      onClick: (e: React.MouseEvent<HTMLAnchorElement>) => e.preventDefault(),
    },
  });
};

export type DynamicCloudProps = {
  iconSlugs?: string[];
  reducedMotion?: boolean;
};

type IconData = Awaited<ReturnType<typeof fetchSimpleIcons>>;

export function IconCloud({
  iconSlugs = SOCIAL_MEDIA_ICON_SLUGS,
  reducedMotion = false,
}: DynamicCloudProps) {
  const [mounted, setMounted] = useState(false);
  const [data, setData] = useState<IconData | null>(null);
  const [failed, setFailed] = useState(false);
  const { resolvedTheme } = useTheme();
  const activeTheme = resolvedTheme || 'dark';

  const slugsKey = iconSlugs.join(',');

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchSimpleIcons({ slugs: iconSlugs })
      .then((res) => {
        if (!cancelled) {
          setData(res);
          setFailed(false);
        }
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slugsKey]);

  const renderedIcons = useMemo(() => {
    if (!data) return null;
    const allIcons = [...Object.values(data.simpleIcons), LINKEDIN_ICON];
    return allIcons.map((icon) => renderCustomIcon(icon, activeTheme));
  }, [data, activeTheme]);

  const mergedProps = useMemo<Omit<ICloud, 'children'>>(
    () => ({
      ...cloudProps,
      options: {
        ...cloudProps.options,
        maxSpeed: reducedMotion ? 0.004 : 0.04,
        minSpeed: reducedMotion ? 0.002 : 0.018,
      },
    }),
    [reducedMotion]
  );

  if (!mounted || (!data && !failed)) {
    return (
      <div
        className="flex aspect-square w-full max-w-[460px] items-center justify-center rounded-full border border-white/10 bg-white/[0.03] backdrop-blur-md"
        aria-label="Loading social media streaming cloud"
      >
        <div className="h-24 w-24 animate-pulse rounded-full bg-gradient-to-tr from-sky-500/30 via-purple-500/30 to-fuchsia-500/30 blur-xl" />
      </div>
    );
  }

  if (failed || !renderedIcons || renderedIcons.length === 0) {
    return (
      <div className="flex flex-wrap items-center justify-center gap-2 rounded-3xl border border-white/10 bg-white/[0.04] p-6 backdrop-blur-md">
        {iconSlugs.map((slug) => (
          <span
            key={slug}
            className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs capitalize text-slate-200"
          >
            {slug}
          </span>
        ))}
      </div>
    );
  }

  return (
    <div
      className="relative flex w-full max-w-[500px] items-center justify-center select-none"
      aria-label="Interactive 3D social media and streaming platform icon cloud"
    >
      <Cloud {...mergedProps}>{renderedIcons}</Cloud>
    </div>
  );
}
