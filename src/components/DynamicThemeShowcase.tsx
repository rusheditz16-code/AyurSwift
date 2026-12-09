'use client';

import React from 'react';
import { ArrowRight, Plus, Minus, Sparkles, RotateCcw } from 'lucide-react';
import { Product } from '@/types';
import { StoreThemeConfig, StoreThemeId } from '@/lib/storeThemes';
import { isVerifiedProductImageUrl } from '@/lib/storeConfig';
import { LazyMedicinePackVisual } from '@/components/LazyMedicinePackVisual';

interface DynamicThemeShowcaseProps {
  theme: StoreThemeConfig;
  products: Product[];
  cartQuantityById: Map<string, number>;
  onAddToCart: (product: Product) => void;
  onUpdateQuantity: (productId: string, quantity: number) => void;
  onViewDetails: (product: Product) => void;
  onResetTheme: () => void;
  onSwitchTheme: (id: StoreThemeId) => void;
  onExploreAll: () => void;
}

function ThemeMotifBackdrop({ motif }: { motif: StoreThemeConfig['motif'] }) {
  if (motif === 'snow') {
    return (
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full opacity-45"
        viewBox="0 0 800 220"
        preserveAspectRatio="none"
      >
        <g fill="#FFFFFF">
          <circle cx="70" cy="34" r="4" />
          <circle cx="145" cy="68" r="2.5" />
          <circle cx="240" cy="28" r="3.5" />
          <circle cx="380" cy="48" r="3" />
          <circle cx="520" cy="24" r="4" />
          <circle cx="640" cy="62" r="2.5" />
          <circle cx="730" cy="34" r="4.5" />
          <circle cx="770" cy="86" r="3" />
        </g>
      </svg>
    );
  }
  if (motif === 'festive') {
    return (
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full opacity-35"
        viewBox="0 0 800 220"
        preserveAspectRatio="none"
      >
        <g fill="#FACC15">
          <circle cx="85" cy="30" r="3" />
          <circle cx="195" cy="52" r="2" />
          <circle cx="340" cy="24" r="2.5" />
          <circle cx="490" cy="42" r="3" />
          <circle cx="635" cy="26" r="2.5" />
          <circle cx="745" cy="55" r="3.5" />
        </g>
        <path
          d="M0 14 Q 200 44 400 14 T 800 14"
          fill="none"
          stroke="#FACC15"
          strokeWidth="1.5"
          strokeDasharray="4 6"
        />
      </svg>
    );
  }
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 w-full h-full opacity-30"
      viewBox="0 0 800 220"
      preserveAspectRatio="none"
    >
      <circle cx="740" cy="30" r="90" fill="currentColor" className="text-white/60" />
      <circle cx="60" cy="190" r="70" fill="currentColor" className="text-white/50" />
    </svg>
  );
}

export function DynamicThemeShowcase({
  theme,
  products,
  cartQuantityById,
  onAddToCart,
  onUpdateQuantity,
  onViewDetails,
  onResetTheme,
  onExploreAll,
}: DynamicThemeShowcaseProps) {
  const featuredTiles = products.slice(0, 6);

  return (
    <section
      aria-label={`${theme.headline} showcase`}
      className={`relative overflow-hidden rounded-3xl border ${theme.stageBgClass} ${theme.stageBorderClass} p-4 sm:p-6 shadow-sm transition-all duration-300`}
    >
      <ThemeMotifBackdrop motif={theme.motif} />

      <div className="relative z-10 space-y-4">
        {/* Centered Blinkit-Style Zone Title Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2.5">
          <div className="space-y-1">
            <div
              className={`inline-flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-[0.14em] ${theme.stageEyebrowClass}`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{theme.eyebrow}</span>
            </div>
            <h1
              className={`text-xl sm:text-3xl font-black tracking-tight leading-tight ${theme.stageTitleClass}`}
            >
              {theme.headline}
            </h1>
            <p className={`text-xs sm:text-sm font-medium ${theme.stageSubtextClass}`}>
              {theme.subheadline} • {products.length} in-stock{' '}
              {products.length === 1 ? 'product' : 'products'}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onExploreAll}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold shadow-xs transition-all active:scale-95 cursor-pointer ${theme.accentBadgeClass}`}
            >
              <span>Shop All {products.length}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onResetTheme}
              className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                theme.isDarkHeader
                  ? 'border-emerald-300/35 bg-white/10 text-white hover:bg-white/20'
                  : 'border-black/10 bg-white/80 text-gray-800 hover:bg-white'
              }`}
              title="Return to All Ayurvedic Classic view"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>All</span>
            </button>
          </div>
        </div>

        {/* Blinkit-Style 3x2 / 6-Column Visual Showcase Tiles */}
        {featuredTiles.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3">
            {featuredTiles.map((product) => {
              const photo =
                (product.images && product.images.find((u) => isVerifiedProductImageUrl(u))) ||
                (product.imageUrl && isVerifiedProductImageUrl(product.imageUrl)
                  ? product.imageUrl
                  : '');
              const discountPct =
                product.mrp > product.sellingPrice
                  ? Math.round(((product.mrp - product.sellingPrice) / product.mrp) * 100)
                  : 0;
              const qty = cartQuantityById.get(product.id) ?? 0;

              return (
                <div
                  key={`zone-tile-${product.id}`}
                  className={`rounded-2xl border ${theme.tileBgClass} ${theme.tileBorderClass} p-2.5 flex flex-col justify-between gap-2 shadow-2xs transition-transform duration-200 hover:-translate-y-0.5`}
                >
                  <button
                    type="button"
                    onClick={() => onViewDetails(product)}
                    className="text-left space-y-2 cursor-pointer group"
                  >
                    <div className="relative w-full aspect-square rounded-xl overflow-hidden bg-white/90 ring-1 ring-black/[0.05]">
                      {discountPct > 0 && (
                        <span
                          className={`absolute top-1.5 left-1.5 z-10 text-[9.5px] font-extrabold px-1.5 py-0.5 rounded-md tabular-nums ${theme.accentBadgeClass}`}
                        >
                          {discountPct}% OFF
                        </span>
                      )}
                      {photo ? (
                        <img
                          src={photo}
                          alt={product.name}
                          width={240}
                          height={240}
                          loading="eager"
                          className="w-full h-full object-cover object-center transition-transform duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <div className="w-full h-full p-2 flex items-center justify-center">
                          <LazyMedicinePackVisual product={product} className="w-full h-full" />
                        </div>
                      )}
                    </div>

                    <div
                      className={`text-[11.5px] sm:text-xs font-extrabold leading-snug line-clamp-2 min-h-[2rem] ${theme.tileTextClass}`}
                    >
                      {product.name}
                    </div>
                  </button>

                  <div className="flex items-center justify-between gap-1.5 pt-0.5">
                    <div className="leading-none">
                      <span className={`text-xs sm:text-sm font-black tabular-nums ${theme.tilePriceClass}`}>
                        ₹{product.sellingPrice}
                      </span>
                      {product.mrp > product.sellingPrice && (
                        <span
                          className={`block text-[9.5px] line-through tabular-nums mt-0.5 ${
                            theme.isDarkHeader ? 'text-white/60' : 'text-gray-400'
                          }`}
                        >
                          ₹{product.mrp}
                        </span>
                      )}
                    </div>

                    {qty === 0 ? (
                      <button
                        type="button"
                        onClick={() => onAddToCart(product)}
                        className={`px-2.5 py-1.5 rounded-lg text-[10.5px] font-extrabold cursor-pointer transition-all active:scale-95 ${
                          theme.isDarkHeader
                            ? 'bg-[#FACC15] hover:bg-[#FDE047] text-[#1B2A21]'
                            : 'bg-[#ECFDF3] hover:bg-[#0C831F] text-[#0C831F] hover:text-white border border-[#0C831F]/40'
                        }`}
                        aria-label={`Add ${product.name} to cart`}
                      >
                        ADD
                      </button>
                    ) : (
                      <div className="inline-flex items-center gap-1 bg-[#0C831F] text-white rounded-lg px-1 py-0.5 text-[10.5px] font-extrabold">
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(product.id, qty - 1)}
                          className="p-0.5 hover:bg-black/15 rounded cursor-pointer"
                          aria-label={`Decrease quantity for ${product.name}`}
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="tabular-nums px-0.5">{qty}</span>
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(product.id, qty + 1)}
                          disabled={qty >= product.stockQuantity}
                          className="p-0.5 hover:bg-black/15 rounded disabled:opacity-40 cursor-pointer"
                          aria-label={`Increase quantity for ${product.name}`}
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
