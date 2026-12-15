import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/product/', '/privacy', '/terms'],
        disallow: ['/admin', '/admin/', '/api/'],
      },
    ],
    sitemap: 'https://www.ayurswift.in/sitemap.xml',
    host: 'https://www.ayurswift.in',
  };
}
