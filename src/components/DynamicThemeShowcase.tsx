'use client';

import React from 'react';
import { ArrowRight, Plus, Minus, Sparkles, RotateCcw } from 'lucide-react';
import { Product } from '@/types';
import { StoreThemeConfig, StoreThemeId } from '@/lib/storeThemes';
import { isVerifiedProductImageUrl } from '@/lib/storeConfig';
import { LazyMedicinePackVisual } from '@/components/LazyMedicinePackVisual';
import type { CategoryTransitionDirection } from '@/components/CategoryTransitionOverlay';
import { useSeasonalTheme } from '@/lib/useSeasonalTheme';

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
  transitionDirection?: CategoryTransitionDirection;
}

function ThemeMotifBackdrop({ motif }: { motif: StoreThemeConfig['motif'] }) {
  switch (motif) {
    case 'snow':
      return (
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full opacity-80"
          viewBox="0 0 800 220"
          preserveAspectRatio="none"
        >
          <g fill="#FFFFFF" className="animate-theme-snow">
            <circle cx="65" cy="30" r="4" />
            <circle cx="155" cy="64" r="2.5" />
            <circle cx="265" cy="24" r="3.5" />
            <circle cx="390" cy="48" r="3" />
            <circle cx="520" cy="22" r="4.2" />
            <circle cx="645" cy="58" r="2.8" />
            <circle cx="745" cy="32" r="4.5" />
          </g>
          <g
            stroke="#FFFFFF"
            strokeWidth="1.4"
            strokeLinecap="round"
            opacity="0.78"
            className="animate-theme-snow-spin"
            style={{ transformOrigin: '215px 46px' }}
          >
            <line x1="215" y1="36" x2="215" y2="56" />
            <line x1="206" y1="41" x2="224" y2="51" />
            <line x1="224" y1="41" x2="206" y2="51" />
          </g>
          <g
            stroke="#BAE6FD"
            strokeWidth="1.5"
            strokeLinecap="round"
            opacity="0.82"
            className="animate-theme-snow-spin"
            style={{ transformOrigin: '585px 38px', animationDelay: '1.1s' }}
          >
            <line x1="585" y1="26" x2="585" y2="50" />
            <line x1="575" y1="32" x2="595" y2="44" />
            <line x1="595" y1="32" x2="575" y2="44" />
          </g>
          <g
            fill="#E0F2FE"
            className="animate-theme-snow"
            style={{ animationDelay: '1.6s' }}
          >
            <circle cx="110" cy="18" r="3" />
            <circle cx="320" cy="60" r="2.5" />
            <circle cx="465" cy="36" r="3.2" />
            <circle cx="695" cy="20" r="3" />
          </g>
        </svg>
      );
    case 'blossom':
      return (
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full opacity-65"
          viewBox="0 0 800 220"
          preserveAspectRatio="none"
        >
          <g fill="#FB7185" fillOpacity="0.28" className="animate-theme-petal">
            <ellipse cx="90" cy="38" rx="11" ry="5.5" transform="rotate(-24 90 38)" />
            <ellipse cx="280" cy="26" rx="9" ry="4.5" transform="rotate(18 280 26)" />
            <ellipse cx="515" cy="42" rx="12" ry="5.5" transform="rotate(-15 515 42)" />
            <ellipse cx="715" cy="32" rx="10" ry="5" transform="rotate(28 715 32)" />
          </g>
          <g
            fill="#F43F5E"
            fillOpacity="0.2"
            className="animate-theme-petal"
            style={{ animationDelay: '1.4s' }}
          >
            <ellipse cx="185" cy="62" rx="8" ry="4" transform="rotate(32 185 62)" />
            <ellipse cx="410" cy="24" rx="8" ry="3.8" transform="rotate(-22 410 24)" />
            <ellipse cx="620" cy="22" rx="10" ry="4.5" transform="rotate(-30 620 22)" />
          </g>
          <g fill="#FDA4AF" fillOpacity="0.22" className="animate-theme-warmth" style={{ transformOrigin: '690px 44px' }}>
            <circle cx="690" cy="44" r="56" />
            <circle cx="120" cy="180" r="46" />
          </g>
        </svg>
      );
    case 'warmth':
      return (
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full"
          viewBox="0 0 800 220"
          preserveAspectRatio="none"
        >
          <g className="animate-theme-warm-ripple" style={{ transformOrigin: '680px 44px' }}>
            <circle cx="680" cy="44" r="68" fill="none" stroke="#F59E0B" strokeOpacity="0.34" strokeWidth="2" />
          </g>
          <g className="animate-theme-warm-ripple" style={{ transformOrigin: '680px 44px', animationDelay: '1.7s' }}>
            <circle cx="680" cy="44" r="68" fill="none" stroke="#D97706" strokeOpacity="0.28" strokeWidth="1.6" />
          </g>
          <g className="animate-theme-warmth" style={{ transformOrigin: '680px 44px' }}>
            <circle cx="680" cy="44" r="95" fill="#F59E0B" fillOpacity="0.18" />
            <circle cx="680" cy="44" r="52" fill="#FBBF24" fillOpacity="0.24" />
          </g>
          <g
            className="animate-theme-warmth"
            style={{ transformOrigin: '110px 180px', animationDelay: '1.5s' }}
          >
            <circle cx="110" cy="180" r="82" fill="#F59E0B" fillOpacity="0.16" />
          </g>
        </svg>
      );
    case 'mint':
      return (
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full opacity-70"
          viewBox="0 0 800 220"
          preserveAspectRatio="none"
        >
          <g fill="#10B981" fillOpacity="0.22" className="animate-theme-mint">
            <circle cx="95" cy="70" r="7" />
            <circle cx="250" cy="48" r="5.5" />
            <circle cx="460" cy="64" r="8" />
            <circle cx="660" cy="42" r="6.5" />
            <circle cx="750" cy="74" r="9" />
          </g>
          <g fill="#059669" fillOpacity="0.18" className="animate-theme-leaf">
            <ellipse cx="165" cy="36" rx="14" ry="6" transform="rotate(-26 165 36)" />
            <ellipse cx="595" cy="28" rx="16" ry="6.5" transform="rotate(20 595 28)" />
          </g>
        </svg>
      );
    case 'festive':
      return (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-44 animate-theme-festive-beam"
            style={{
              background:
                'linear-gradient(90deg, rgba(250,204,21,0) 0%, rgba(250,204,21,0.22) 50%, rgba(250,204,21,0) 100%)',
            }}
          />
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 w-full h-full"
            viewBox="0 0 800 220"
            preserveAspectRatio="none"
          >
            <g fill="#FACC15" className="animate-theme-sparkle">
              <circle cx="75" cy="28" r="3" />
              <circle cx="210" cy="48" r="2.4" />
              <circle cx="365" cy="22" r="3" />
              <circle cx="530" cy="38" r="3.2" />
              <circle cx="725" cy="28" r="3.5" />
            </g>
            <g
              fill="#FEF08A"
              className="animate-theme-sparkle"
              style={{ animationDelay: '1.2s' }}
            >
              <circle cx="145" cy="20" r="2.2" />
              <circle cx="445" cy="52" r="2.6" />
              <circle cx="640" cy="22" r="2.8" />
            </g>
            <path
              d="M0 12 Q 200 36 400 12 T 800 12"
              fill="none"
              stroke="#FACC15"
              strokeOpacity="0.4"
              strokeWidth="1.5"
              strokeDasharray="4 6"
            />
          </svg>
        </>
      );
    case 'leaves':
    default:
      return (
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full opacity-40"
          viewBox="0 0 800 220"
          preserveAspectRatio="none"
        >
          <g fill="#15803D" fillOpacity="0.16" className="animate-theme-leaf">
            <ellipse cx="710" cy="36" rx="18" ry="8" transform="rotate(-25 710 36)" />
            <ellipse cx="110" cy="44" rx="14" ry="6" transform="rotate(20 110 44)" />
          </g>
        </svg>
      );
  }
}

export const DynamicThemeShowcase = React.memo(function DynamicThemeShowcase({
  theme,
  products,
  cartQuantityById,
  onAddToCart,
  onUpdateQuantity,
  onViewDetails,
  onResetTheme,
  onExploreAll,
  transitionDirection = 'right',
}: DynamicThemeShowcaseProps) {
  const ACTIVE_SEASON = useSeasonalTheme();
  const isUttarayan = ACTIVE_SEASON.id === 'uttarayan';
  const stageBgImgSrc =
    isUttarayan && theme.id === 'skin'
      ? '/uttarayan/stage-uttarayan-sky.webp?v=2'
      : theme.stageBgImage;
  const featuredTiles = products.slice(0, 6);
  const stageAnimCls =
    transitionDirection === 'left'
      ? 'animate-cat-stage-left'
      : transitionDirection === 'zoom'
      ? 'animate-cat-stage-zoom'
      : 'animate-cat-stage-right';
  const tileAnimCls =
    transitionDirection === 'left'
      ? 'animate-cat-tile-left'
      : transitionDirection === 'zoom'
      ? 'animate-cat-tile-zoom'
      : 'animate-cat-tile-right';

  return (
    <div className="space-y-3">
      {/* Photorealistic Merry Christmas Velvet Banner (Skin & Hair during Christmas) */}
      {ACTIVE_SEASON.isChristmas && theme.christmasBannerImage && (
        <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl border-[1.5px] border-[#D8AE6C]/70 shadow-[0_10px_28px_rgba(74,8,23,0.22)] h-[112px] sm:h-[168px] bg-[#5C0C1A]">
          <img
            src={theme.christmasBannerImage}
            alt="Merry Christmas — Winter Ayurvedic Specials"
            loading="eager"
            fetchPriority="high"
            decoding="async"
            className="w-full h-full object-cover object-center select-none"
          />
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-4 pb-4 sm:pb-5">
            <div className="flex items-center gap-1.5 text-[10px] sm:text-xs font-extrabold tracking-[0.22em] text-[#FCE6A8] drop-shadow-[0_2px_4px_rgba(0,0,0,0.6)]">
              <span>❄</span>
              <span
                className="text-xl sm:text-3xl font-black tracking-tight bg-gradient-to-b from-[#FFF6D1] via-[#F2CA6B] to-[#C88E2B] bg-clip-text text-transparent drop-shadow-[0_2px_8px_rgba(0,0,0,0.55)]"
                style={{ fontFamily: 'var(--font-fraunces), Georgia, serif' }}
              >
                MERRY
              </span>
              <span>❄</span>
            </div>
            <div
              className="text-2xl sm:text-4xl font-black tracking-wide leading-none -mt-0.5 bg-gradient-to-b from-[#FFF8DC] via-[#F5CE72] to-[#C58A27] bg-clip-text text-transparent drop-shadow-[0_3px_10px_rgba(0,0,0,0.65)]"
              style={{ fontFamily: 'var(--font-fraunces), Georgia, serif' }}
            >
              CHRISTMAS
            </div>
            <div className="mt-1 text-[10.5px] sm:text-xs font-bold tracking-[0.06em] text-[#FFF3D1] drop-shadow-[0_1px_4px_rgba(0,0,0,0.75)]">
              Winter Ayurvedic Specials
            </div>
          </div>
        </div>
      )}

      {/* Photorealistic Happy Uttarayan Panoramic Banner (Skin & Hair during Dec 26 – Jan 14) */}
      {isUttarayan && theme.id === 'skin' && (
        <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl border-[1.5px] border-[#D8B464]/75 shadow-[0_10px_28px_rgba(14,34,58,0.24)] h-[116px] sm:h-[168px] bg-[#162844]">
          <img
            src="/uttarayan/banner-happy-uttarayan.webp?v=2"
            alt="Happy Uttarayan — Kite Festival Ayurvedic Specials"
            loading="eager"
            fetchPriority="high"
            decoding="async"
            className="w-full h-full object-cover object-center select-none"
          />
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-4">
            <div className="flex items-center gap-1.5 text-[11px] sm:text-sm font-extrabold tracking-[0.22em] text-[#FCE6A8] drop-shadow-[0_2px_6px_rgba(0,0,0,0.65)]">
              <span>✦</span>
              <span>HAPPY</span>
              <span>✦</span>
            </div>
            <div
              className="text-2xl sm:text-4xl font-black tracking-[0.06em] leading-none mt-0.5 bg-gradient-to-b from-[#FFF8DC] via-[#F2CA6B] to-[#C88E2B] bg-clip-text text-transparent drop-shadow-[0_3px_10px_rgba(0,0,0,0.7)]"
              style={{ fontFamily: 'var(--font-fraunces), Georgia, serif' }}
            >
              UTTARAYAN
            </div>
            <div className="mt-1 text-[10.5px] sm:text-xs font-bold tracking-[0.05em] text-[#FFF3D1] drop-shadow-[0_1px_4px_rgba(0,0,0,0.8)]">
              Kite Festival Ayurvedic Specials
            </div>
          </div>
        </div>
      )}

      <section
        key={theme.id}
        aria-label={`${theme.headline} showcase`}
        className={`relative overflow-hidden rounded-2xl sm:rounded-3xl border-[1.5px] ${
          isUttarayan && theme.id === 'skin'
            ? 'bg-gradient-to-br from-[#0C3E4A] via-[#17545E] to-[#3B4249] border-[#D8B464]/75'
            : `${theme.stageBgClass} ${theme.stageBorderClass}`
        } p-3 sm:p-4.5 shadow-[0_12px_32px_-8px_rgba(15,23,42,0.28)] transition-colors duration-150 ${stageAnimCls}`}
      >
        {stageBgImgSrc && (
          <>
            <img
              src={stageBgImgSrc}
              alt=""
              aria-hidden="true"
              loading="eager"
              fetchPriority="high"
              decoding="async"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right opacity-100 select-none"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/45 via-black/15 to-transparent"
            />
          </>
        )}
        {!(isUttarayan && theme.id === 'skin') && <ThemeMotifBackdrop motif={theme.motif} />}

      <div className="relative z-10 space-y-2.5 sm:space-y-3.5">
        {/* Compact Blinkit-Plus Zone Title Bar */}
        <div className="flex items-start sm:items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div
              className={`animate-cat-text-reveal inline-flex items-center gap-1 text-[9px] sm:text-[10px] font-extrabold uppercase tracking-[0.12em] ${theme.stageEyebrowClass}`}
            >
              <Sparkles className="w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0" />
              <span className="truncate">{theme.eyebrow}</span>
              <span>•</span>
              <span className="shrink-0">{products.length} items</span>
            </div>
            <h1
              className={`animate-cat-text-reveal text-base sm:text-2xl font-black tracking-tight leading-snug sm:leading-tight ${theme.stageTitleClass}`}
            >
              {theme.headline}
            </h1>
            <p
              className={`animate-cat-text-reveal text-[11px] sm:text-xs font-medium line-clamp-1 ${theme.stageSubtextClass}`}
            >
              {theme.subheadline}
            </p>
          </div>

          <div className="animate-cat-text-reveal flex items-center gap-1.5 shrink-0 pt-0.5 sm:pt-0">
            {theme.stageHighlightPill && (
              <span className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold tracking-wide text-white/95 border border-white/25 bg-black/25 backdrop-blur-xs shadow-2xs">
                <Sparkles className="w-3 h-3 text-amber-300 shrink-0" />
                <span>{theme.stageHighlightPill}</span>
              </span>
            )}
            <button
              type="button"
              onClick={onExploreAll}
              className={`tap-spring inline-flex items-center gap-1 px-3 sm:px-3.5 py-1.5 rounded-full text-[11px] sm:text-xs font-extrabold shadow-sm transition-[transform,background-color] duration-150 active:scale-95 cursor-pointer whitespace-nowrap ${theme.seeAllBtnClass}`}
            >
              <span>See All ({products.length})</span>
              <ArrowRight className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            </button>
            <button
              type="button"
              onClick={onResetTheme}
              className="hidden sm:inline-flex tap-spring items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold border border-white/25 bg-white/15 text-white hover:bg-white/25 backdrop-blur-xs transition-[transform,background-color] duration-150 cursor-pointer"
              title="Return to All Ayurvedic Classic view"
            >
              <RotateCcw className="w-3 h-3" />
              <span>All</span>
            </button>
          </div>
        </div>

        {/* Mobile: Smooth Horizontal Swipe Rail | Desktop: 6-Column Visual Showcase */}
        {featuredTiles.length > 0 && (
          <div className="flex overflow-x-auto no-scrollbar snap-x snap-mandatory gap-2.5 pb-1 -mx-1 px-1 lg:grid lg:grid-cols-6 lg:overflow-visible lg:pb-0 lg:mx-0 lg:px-0">
            {featuredTiles.map((product, idx) => {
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
                  key={`zone-tile-${theme.id}-${product.id}`}
                  style={{ animationDelay: `${idx * 14}ms` }}
                  className={`${tileAnimCls} w-[144px] sm:w-[160px] shrink-0 snap-start lg:w-auto rounded-2xl border-[1.5px] ${theme.tileBgClass} ${theme.tileBorderClass} p-2 flex flex-col justify-between gap-1.5 shadow-[0_6px_18px_rgba(0,0,0,0.16)] transition-transform duration-150 hover:-translate-y-0.5`}
                >
                  <button
                    type="button"
                    onClick={() => onViewDetails(product)}
                    className="text-left space-y-1.5 cursor-pointer group"
                  >
                    <div className="relative w-full aspect-square rounded-xl overflow-hidden bg-white ring-1 ring-black/[0.05]">
                      {discountPct > 0 && (
                        <span
                          className={`absolute top-1.5 left-1.5 z-10 text-[9px] sm:text-[10px] font-extrabold px-2 py-0.5 rounded-full tabular-nums shadow-xs ${theme.discountBadgeClass}`}
                        >
                          {discountPct}% OFF
                        </span>
                      )}
                      {ACTIVE_SEASON.isChristmas && theme.id === 'skin' && (
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute top-1 right-1.5 z-10 text-[#D8AE6C]/80 text-xs"
                        >
                          ❄
                        </span>
                      )}
                      {isUttarayan && (
                        <svg
                          aria-hidden="true"
                          viewBox="0 0 20 26"
                          fill="none"
                          className="pointer-events-none absolute top-1.5 right-1.5 z-10 w-3.5 h-4 text-[#C9A04B]/75"
                        >
                          <path d="M10 1 L18 9 L10 17 L2 9 Z" stroke="currentColor" strokeWidth="1.2" />
                          <path d="M10 1 L10 17 M2 9 Q10 6 18 9" stroke="currentColor" strokeWidth="0.8" />
                          <path d="M10 17 C8 20 12 22 9 25" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
                        </svg>
                      )}
                      {photo ? (
                        <img
                          src={photo}
                          alt={product.name}
                          width={200}
                          height={200}
                          loading="eager"
                          fetchPriority="high"
                          decoding="async"
                          className="w-full h-full object-cover object-center transition-transform duration-200 group-hover:scale-[1.05]"
                        />
                      ) : (
                        <div className="w-full h-full p-2 flex items-center justify-center">
                          <LazyMedicinePackVisual product={product} className="w-full h-full" />
                        </div>
                      )}
                    </div>

                    <div
                      className={`text-[10.5px] sm:text-[11.5px] font-extrabold leading-tight line-clamp-2 min-h-[1.75rem] ${theme.tileTextClass}`}
                    >
                      {product.name}
                    </div>
                  </button>

                  <div className="flex items-center justify-between gap-1 pt-0.5">
                    <div className="leading-none min-w-0">
                      <span
                        className={`text-[11px] sm:text-xs font-black tabular-nums ${theme.tilePriceClass}`}
                      >
                        ₹{product.sellingPrice}
                      </span>
                      {product.mrp > product.sellingPrice && (
                        <span className="hidden sm:inline ml-1 text-[9.5px] line-through tabular-nums text-gray-400">
                          ₹{product.mrp}
                        </span>
                      )}
                    </div>

                    {qty === 0 ? (
                      <button
                        type="button"
                        onClick={() => onAddToCart(product)}
                        className={`px-2.5 py-1 rounded-full text-[10px] sm:text-[11px] font-extrabold cursor-pointer transition-all active:scale-95 shrink-0 border-[1.5px] ${theme.addBtnClass}`}
                        aria-label={`Add ${product.name} to cart`}
                      >
                        + ADD
                      </button>
                    ) : (
                      <div
                        className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] sm:text-[10.5px] font-extrabold shrink-0 shadow-xs ${theme.ctaBtnClass}`}
                      >
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(product.id, qty - 1)}
                          className="p-0.5 hover:bg-black/15 rounded cursor-pointer"
                          aria-label={`Decrease quantity for ${product.name}`}
                        >
                          <Minus className="w-2.5 h-2.5" />
                        </button>
                        <span className="tabular-nums px-0.5">{qty}</span>
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(product.id, qty + 1)}
                          disabled={qty >= product.stockQuantity}
                          className="p-0.5 hover:bg-black/15 rounded disabled:opacity-40 cursor-pointer"
                          aria-label={`Increase quantity for ${product.name}`}
                        >
                          <Plus className="w-2.5 h-2.5" />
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
    </div>
  );
});
