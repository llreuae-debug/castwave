import { test, expect } from '@playwright/test';

const PUBLIC_PAGES = ['/landing', '/pricing', '/terms', '/privacy', '/design', '/auth'];

const VIEWPORTS = [
  { name: 'desktop-1920', width: 1920, height: 1080 },
  { name: 'desktop-1440', width: 1440, height: 900 },
  { name: 'desktop-1280', width: 1280, height: 800 },
  { name: 'laptop-1024', width: 1024, height: 768 },
  { name: 'tablet-768', width: 768, height: 1024 },
  { name: 'mobile-430', width: 430, height: 932 },
  { name: 'mobile-390', width: 390, height: 844 },
  { name: 'mobile-375', width: 375, height: 812 },
  { name: 'mobile-320', width: 320, height: 568 },
];

test('Master Audit: Helvetica-only typography, SEO metadata, robots.txt, sitemap.xml, Schema.org, links, and responsive viewports', async ({
  page,
  request,
}) => {
  // 1. robots.txt and sitemap.xml
  const robotsRes = await request.get('/robots.txt');
  expect(robotsRes.status()).toBe(200);
  const robotsTxt = await robotsRes.text();
  expect(robotsTxt).toContain('Sitemap:');
  expect(robotsTxt).toContain('/sitemap.xml');

  const sitemapRes = await request.get('/sitemap.xml');
  expect(sitemapRes.status()).toBe(200);
  const sitemapXml = await sitemapRes.text();
  expect(sitemapXml).toContain('/landing');
  expect(sitemapXml).toContain('/pricing');

  // 2. Per-page SEO, Helvetica typography, Schema.org JSON-LD, and internal link crawl
  const seenTitles = new Set<string>();
  const internalLinks = new Set<string>();

  for (const route of PUBLIC_PAGES) {
    await page.goto(route, { waitUntil: 'networkidle' });

    const title = await page.title();
    expect(title.length).toBeGreaterThan(5);
    expect(seenTitles.has(title)).toBe(false);
    seenTitles.add(title);

    const description = await page.locator('meta[name="description"]').getAttribute('content');
    expect(description && description.length > 20).toBe(true);

    const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
    expect(canonical).toContain(route);

    // Exactly one H1 per page
    const h1Count = await page.locator('h1').count();
    expect(h1Count).toBe(1);

    // Helvetica font family exclusively (no Josefin, Inter, or JetBrains)
    const fonts = await page.evaluate(() => {
      const els = [
        document.body,
        document.querySelector('h1'),
        document.querySelector('p'),
        document.querySelector('button'),
      ].filter(Boolean) as Element[];
      return els.map((el) => getComputedStyle(el).fontFamily);
    });
    for (const ff of fonts) {
      expect(ff.toLowerCase()).toContain('helvetica');
      expect(ff.toLowerCase()).not.toContain('josefin');
      expect(ff.toLowerCase()).not.toContain('inter');
      expect(ff.toLowerCase()).not.toContain('jetbrains');
    }

    // Valid JSON-LD structured data present
    const ldScripts = await page.locator('script[type="application/ld+json"]').allTextContents();
    expect(ldScripts.length).toBeGreaterThanOrEqual(2);
    for (const raw of ldScripts) {
      expect(() => JSON.parse(raw)).not.toThrow();
    }

    // Collect internal links
    const hrefs = await page.locator('a[href]').evaluateAll((anchors) =>
      anchors.map((a) => a.getAttribute('href') || '')
    );
    for (const href of hrefs) {
      expect(href.trim().length).toBeGreaterThan(0);
      if (href.startsWith('/') && !href.startsWith('//')) {
        internalLinks.add(href.split('#')[0] || '/');
      }
    }
  }

  // 3. Verify every discovered internal link returns < 400
  for (const link of internalLinks) {
    const res = await request.get(link);
    expect(res.status(), `Broken internal link: ${link}`).toBeLessThan(400);
  }

  // 4. Responsive audit across all 9 viewports (1920px down to 320px) — zero horizontal scroll
  for (const route of ['/landing', '/pricing', '/design', '/auth']) {
    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto(route, { waitUntil: 'domcontentloaded' });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth
      );
      expect(
        overflow,
        `Horizontal overflow on ${route} at ${vp.name} (${vp.width}px): ${overflow}px`
      ).toBeLessThanOrEqual(1);
    }
  }
});
