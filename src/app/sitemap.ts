import type { MetadataRoute } from 'next';

const LAST_MODIFIED = new Date('2026-12-10T00:00:00.000Z');

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: 'https://www.ayurswift.in/',
      lastModified: LAST_MODIFIED,
      changeFrequency: 'daily',
      priority: 1,
    },
    {
      url: 'https://www.ayurswift.in/privacy',
      lastModified: LAST_MODIFIED,
      changeFrequency: 'monthly',
      priority: 0.4,
    },
    {
      url: 'https://www.ayurswift.in/terms',
      lastModified: LAST_MODIFIED,
      changeFrequency: 'monthly',
      priority: 0.4,
    },
  ];
}
