import { Suspense } from 'react';
import { StorefrontClient } from '@/components/StorefrontClient';
import { getCachedPublicCatalog } from '@/lib/catalogCache';
import { getCachedPublicSettings } from '@/lib/settingsCache';
import { DEFAULT_SETTINGS, INITIAL_PRODUCTS } from '@/lib/initialData';
import { deduplicatePublicCatalog, normalizeProductMetadata } from '@/lib/productUtils';

async function StorefrontLoader() {
  const [catalogResult, settings] = await Promise.all([
    getCachedPublicCatalog().catch(() => null),
    getCachedPublicSettings().catch(() => DEFAULT_SETTINGS),
  ]);

  const initialProducts =
    catalogResult?.products ??
    deduplicatePublicCatalog(
      INITIAL_PRODUCTS.filter((p) => p.isLive && p.stockQuantity > 0).map((p) =>
        normalizeProductMetadata({ ...p, agencyCostPrice: 0 })
      )
    );

  return (
    <StorefrontClient
      initialProducts={initialProducts}
      initialSettings={settings}
    />
  );
}

export default function StorefrontPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F8F6F1]" aria-busy="true" />}>
      <StorefrontLoader />
    </Suspense>
  );
}
