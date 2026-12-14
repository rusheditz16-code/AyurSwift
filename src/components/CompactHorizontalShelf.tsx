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
        <h2 className="font-black text-base sm:text-lg text-[#181B18] tracking-tight truncate">
          {title}
        </h2>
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
              className="w-[126px] sm:w-[158px] shrink-0 snap-start flex flex-col gap-1.5 group"
            >
              {/* Clean 1:1 Photo Box with Overlapping Bottom-Right ADD Pill (JioMart / Blinkit Style) */}
              <div className="relative w-full aspect-square rounded-2xl bg-white border border-[#E6DFD3] overflow-hidden shadow-2xs">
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

                {/* Pack Size Tag (bottom-left) + Overlapping ADD / Stepper Pill (bottom-right) */}
                <span className="absolute bottom-1.5 left-1.5 z-10 bg-white/92 backdrop-blur-xs text-[#4A463E] text-[9px] font-bold px-1.5 py-0.5 rounded-md border border-black/5 max-w-[54%] truncate pointer-events-none">
                  {product.packSize}
                </span>

                <div className="absolute bottom-1.5 right-1.5 z-20">
                  {qty === 0 ? (
                    <button
                      type="button"
                      onClick={() => onAddToCart(product)}
                      aria-label={`Add ${product.name} to cart`}
                      className={`tap-spring h-7 px-2.5 rounded-xl border font-black text-[10.5px] shadow-sm cursor-pointer transition-colors ${addBtnCls}`}
                    >
                      ADD
                    </button>
                  ) : (
                    <div
                      className={`h-7 flex items-center gap-0.5 px-1 rounded-xl shadow-sm font-extrabold text-[10.5px] ${ctaBtnCls}`}
                    >
                      <button
                        type="button"
                        onClick={() => onUpdateQuantity(product.id, qty - 1)}
                        className="p-0.5 hover:bg-black/15 rounded cursor-pointer"
                        aria-label={`Decrease quantity for ${product.name}`}
                      >
                        <Minus className="w-3 h-3 stroke-[2.5]" />
                      </button>
                      <span className="tabular-nums px-0.5">{qty}</span>
                      <button
                        type="button"
                        onClick={() => onUpdateQuantity(product.id, qty + 1)}
                        disabled={qty >= product.stockQuantity}
                        className="p-0.5 hover:bg-black/15 rounded disabled:opacity-40 cursor-pointer"
                        aria-label={`Increase quantity for ${product.name}`}
                      >
                        <Plus className="w-3 h-3 stroke-[2.5]" />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Price, Title & Fast Delivery Cue */}
              <div className="px-0.5 space-y-0.5">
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
                  className="block w-full text-left text-[11.5px] sm:text-xs font-bold text-[#181B18] leading-snug line-clamp-2 hover:text-[#0C831F] cursor-pointer"
                >
                  {product.name}
                </button>

                <div className="inline-flex items-center gap-0.5 text-[9.5px] font-bold text-[#5C5346]">
                  <Zap className="w-2.5 h-2.5 text-[#0C831F] fill-[#0C831F]" />
                  <span className="truncate">{deliveryBadgeText}</span>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
