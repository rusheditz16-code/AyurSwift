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

function StorefrontInstantSkeleton() {
  return (
    <div className="min-h-screen bg-[#F8F6F1] flex flex-col" aria-busy="true" aria-label="Loading AyurSwift storefront">
      <div className="sticky top-0 z-40 bg-white/95 border-b border-[#DCE7DF] shadow-2xs">
        <div className="max-w-7xl mx-auto px-3 sm:px-5 h-14 flex items-center justify-between gap-3">
          <div className="h-7 w-28 rounded-lg bg-[#E5EFE8] animate-pulse" />
          <div className="hidden md:block flex-1 max-w-md h-9 rounded-xl bg-[#F3EFE6] animate-pulse" />
          <div className="h-9 w-20 rounded-xl bg-[#E5EFE8] animate-pulse" />
        </div>
        <div className="border-t border-[#E5EFE8] px-3 sm:px-5 h-9 flex items-center gap-2 overflow-hidden max-w-7xl mx-auto">
          {[1, 2, 3, 4, 5].map((n) => (
            <div key={n} className="h-5 w-20 rounded-lg bg-[#EAF2EC] animate-pulse shrink-0" />
          ))}
        </div>
      </div>

      <main className="max-w-7xl mx-auto px-3 sm:px-5 pt-3 sm:pt-4 flex-1 w-full space-y-4">
        <div className="h-16 sm:h-18 rounded-2xl bg-[#103826]/90 animate-pulse" />
        <div className="flex gap-2 overflow-hidden">
          {[1, 2, 3, 4, 5].map((n) => (
            <div key={n} className="h-12 w-36 rounded-xl bg-white border border-[#E5DAC6] animate-pulse shrink-0" />
          ))}
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 pt-1">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
            <div key={n} className="bg-white rounded-2xl border border-[#E5DAC6] p-2.5 space-y-2.5 animate-pulse">
              <div className="aspect-square rounded-xl bg-[#F3EFE6]" />
              <div className="h-3 w-1/2 rounded bg-[#ECE6DA]" />
              <div className="h-4 w-5/6 rounded bg-[#E5DEC9]" />
              <div className="h-8 w-full rounded-xl bg-[#EAF2EC]" />
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}

export default function StorefrontPage() {
  return (
    <Suspense fallback={<StorefrontInstantSkeleton />}>
      <StorefrontLoader />
    </Suspense>
  );
}
