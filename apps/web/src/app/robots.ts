import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const appUrl = process.env.APP_URL || 'http://localhost:3000';
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/landing', '/pricing', '/terms', '/privacy', '/design', '/auth', '/w/', '/embed/'],
        disallow: ['/api/', '/admin', '/render/', '/invite/'],
      },
    ],
    sitemap: `${appUrl}/sitemap.xml`,
  };
}
