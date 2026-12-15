import type { MetadataRoute } from 'next';
import { getCachedPublicCatalog } from '@/lib/catalogCache';
import { INITIAL_PRODUCTS } from '@/lib/initialData';

const SITE_URL = 'https://www.ayurswift.in';
const LAST_MODIFIED = new Date('2026-12-15T00:00:00.000Z');

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const catalogResult = await getCachedPublicCatalog().catch(() => null);
  const products = catalogResult?.products ?? INITIAL_PRODUCTS.filter((p) => p.isLive);

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: `${SITE_URL}/`,
      lastModified: LAST_MODIFIED,
      changeFrequency: 'daily',
      priority: 1,
    },
    {
      url: `${SITE_URL}/privacy`,
      lastModified: LAST_MODIFIED,
      changeFrequency: 'monthly',
      priority: 0.4,
    },
    {
      url: `${SITE_URL}/terms`,
      lastModified: LAST_MODIFIED,
      changeFrequency: 'monthly',
      priority: 0.4,
    },
  ];

  const productRoutes: MetadataRoute.Sitemap = products.slice(0, 200).map((p) => ({
    url: `${SITE_URL}/product/${encodeURIComponent(p.id)}`,
    lastModified: LAST_MODIFIED,
    changeFrequency: 'weekly',
    priority: 0.8,
  }));

  return [...staticRoutes, ...productRoutes];
}
