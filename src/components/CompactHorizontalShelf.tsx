'use client';

import React from 'react';
import { Plus, Minus, Zap } from 'lucide-react';
import { Product } from '@/types';
import { isVerifiedProductImageUrl } from '@/lib/storeConfig';
import type { StoreThemeConfig } from '@/lib/storeThemes';
import { LazyMedicinePackVisual } from '@/components/LazyMedicinePackVisual';

interface CompactHorizontalShelfProps {
  title: string;
  products: Product[];
  cartQuantityById: Map<string, number>;
  deliveryBadgeText: string;
  onAddToCart: (product: Product) => void;
  onUpdateQuantity: (productId: string, quantity: number) => void;
  onViewDetails: (product: Product) => void;
  onViewAll: () => void;
  theme?: StoreThemeConfig;
}

import { getActiveSeasonalTheme } from '@/lib/seasonalThemeEngine';

const IS_CHRISTMAS = getActiveSeasonalTheme().isChristmas;

export function CompactHorizontalShelf({
  title,
  products,
  cartQuantityById,
  deliveryBadgeText,
  onAddToCart,
  onUpdateQuantity,
  onViewDetails,
  onViewAll,
  theme,
}: CompactHorizontalShelfProps) {
  if (products.length === 0) return null;

  const badgeCls = theme?.accentBadgeClass || 'bg-[#0C831F] text-white';
  const addBtnCls =
    theme?.addBtnClass ||
    'bg-white hover:bg-[#0C831F] text-[#0C831F] hover:text-white border-[#0C831F]/60 hover:border-[#0C831F]';
  const ctaBtnCls = theme?.ctaBtnClass || 'bg-[#0C831F] text-white';
  const linkCls = theme?.stageEyebrowClass || 'text-[#0C831F]';

  return (
    <section className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className={`${IS_CHRISTMAS ? 'font-serif font-bold text-[19px]' : 'font-black text-base sm:text-lg'} text-[#181B18] tracking-tight truncate`}>
            {title}
          </h2>
          {IS_CHRISTMAS && (
            <svg className="w-5 h-5 text-[#4E8B55] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
              <path strokeLinecap="round" d="M4 20 C9 15 14 10 20 4" />
              <path strokeLinecap="round" d="M8 16 L6 11 M12 12 L10 7 M16 8 L15 4 M10 14 L15 16 M14 10 L19 12" />
            </svg>
          )}
        </div>
        <button
          type="button"
          onClick={onViewAll}
          className={`text-xs sm:text-sm font-extrabold hover:underline shrink-0 cursor-pointer ${linkCls}`}
        >
          View all
        </button>
      </div>

      <div className="flex gap-2.5 sm:gap-3.5 overflow-x-auto no-scrollbar pb-1 snap-x">
        {products.slice(0, 8).map((product) => {
          const photo =
            (isVerifiedProductImageUrl(product.imageUrl) && product.imageUrl) ||
            (product.images || []).find((u) => isVerifiedProductImageUrl(u)) ||
            '';
          const qty = cartQuantityById.get(product.id) ?? 0;
          const discountPct =
            product.mrp > product.sellingPrice
              ? Math.round(((product.mrp - product.sellingPrice) / product.mrp) * 100)
              : 0;

          return (
            <article
              key={`shelf-${title}-${product.id}`}
              className="w-[114px] sm:w-[146px] shrink-0 snap-start rounded-xl sm:rounded-2xl border border-[#DFD3BE] bg-white p-1.5 sm:p-2 shadow-[0_4px_14px_rgba(15,81,50,0.05)] flex flex-col justify-between gap-1.5 group hover:border-[#B88A44]/70 transition-colors"
            >
              <div className="space-y-1.5">
                {/* Unobstructed 1:1 Product Photo */}
                <div className="relative w-full aspect-square rounded-xl bg-[#FAF8F4] border border-[#ECE4D7] overflow-hidden">
                  {discountPct > 0 && (
                    <span
                      className={`absolute top-1.5 left-1.5 z-10 text-[9px] font-extrabold px-1.5 py-0.5 rounded-md tabular-nums pointer-events-none ${badgeCls}`}
                    >
                      {discountPct}% OFF
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => onViewDetails(product)}
                    aria-label={`View ${product.name}`}
                    className="w-full h-full block cursor-pointer"
                  >
                    {photo ? (
                      <img
                        src={photo}
                        alt={product.name}
                        width={160}
                        height={160}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover object-center transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="w-full h-full p-2.5 bg-white flex items-center justify-center">
                        <LazyMedicinePackVisual product={product} className="w-full h-full" />
                      </div>
                    )}
                  </button>

                  {/* Pack Size Tag (bottom-left) */}
                  <span className="absolute bottom-1.5 left-1.5 z-10 bg-white/92 backdrop-blur-xs text-[#4A463E] text-[9px] font-bold px-1.5 py-0.5 rounded-md border border-black/5 max-w-[78%] truncate pointer-events-none">
                    {product.packSize}
                  </span>
                </div>

                {/* Price & Fixed-Height 2-Line Title */}
                <div className="px-0.5 space-y-1">
                  <div className="flex items-baseline gap-1.5 tabular-nums leading-none">
                    <span className="font-black text-[13.5px] sm:text-sm text-[#181B18]">
                      ₹{product.sellingPrice}
                    </span>
                    {product.mrp > product.sellingPrice && (
                      <span className="text-[10px] text-[#8A8277] line-through">
                        ₹{product.mrp}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onViewDetails(product)}
                    className="block w-full text-left text-[10.5px] sm:text-xs font-bold text-[#181B18] leading-snug line-clamp-2 min-h-[1.85rem] sm:min-h-[2.15rem] hover:text-[#0C831F] cursor-pointer"
                  >
                    {product.name}
                  </button>
                </div>
              </div>

              {/* Aligned Delivery Timestamp + Bottom Full-Width ADD Button */}
              <div className="space-y-1 pt-0.5">
                <div className="inline-flex items-center gap-0.5 text-[9px] sm:text-[9.5px] font-bold text-[#5C5346] px-0.5">
                  <Zap className="w-2.5 h-2.5 text-[#0C831F] fill-[#0C831F] shrink-0" />
                  <span className="truncate">{deliveryBadgeText}</span>
                </div>

                {qty === 0 ? (
                  <button
                    type="button"
                    onClick={() => onAddToCart(product)}
                    aria-label={`Add ${product.name} to cart`}
                    className={`tap-spring w-full h-7 sm:h-8 rounded-lg sm:rounded-xl border font-black text-[10px] sm:text-[11px] shadow-2xs cursor-pointer transition-colors ${addBtnCls}`}
                  >
                    + ADD
                  </button>
                ) : (
                  <div
                    className={`w-full h-7 sm:h-8 flex items-center justify-between px-1.5 sm:px-2 rounded-lg sm:rounded-xl shadow-2xs font-extrabold text-[10.5px] sm:text-[11px] ${ctaBtnCls}`}
                  >
                    <button
                      type="button"
                      onClick={() => onUpdateQuantity(product.id, qty - 1)}
                      className="p-1 hover:bg-black/15 rounded cursor-pointer"
                      aria-label={`Decrease quantity for ${product.name}`}
                    >
                      <Minus className="w-3 h-3 stroke-[2.5]" />
                    </button>
                    <span className="tabular-nums">{qty}</span>
                    <button
                      type="button"
                      onClick={() => onUpdateQuantity(product.id, qty + 1)}
                      disabled={qty >= product.stockQuantity}
                      className="p-1 hover:bg-black/15 rounded disabled:opacity-40 cursor-pointer"
                      aria-label={`Increase quantity for ${product.name}`}
                    >
                      <Plus className="w-3 h-3 stroke-[2.5]" />
                    </button>
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
