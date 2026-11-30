'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { Plus, Minus } from 'lucide-react';
import { DeliveryType, Product } from '@/types';
import { isVerifiedProductImageUrl } from '@/lib/initialData';
import { MedicinePackVisual } from '@/components/MedicinePackVisual';

interface ProductCardProps {
  product: Product;
  quantityInCart: number;
  onAddToCart: (product: Product) => void;
  onUpdateQuantity: (productId: string, quantity: number) => void;
  onViewDetails: (product: Product) => void;
  dispatchType?: DeliveryType;
  compact?: boolean;
}

export function ProductCard({
  product,
  quantityInCart,
  onAddToCart,
  onUpdateQuantity,
  onViewDetails,
  compact = false,
}: ProductCardProps) {
  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [failedMap, setFailedMap] = useState<Record<number, boolean>>({});

  const verifiedGallery = useMemo(() => {
    const rawList =
      product.images && product.images.length > 0
        ? product.images
        : product.imageUrl
          ? [product.imageUrl]
          : [];
    return rawList.filter((u) => isVerifiedProductImageUrl(u));
  }, [product.images, product.imageUrl]);

  useEffect(() => {
    setActiveImgIdx(0);
    setFailedMap({});
  }, [product.id, verifiedGallery.length]);

  const safeIdx = verifiedGallery.length > 0 ? activeImgIdx % verifiedGallery.length : 0;
  const activePhotoUrl = verifiedGallery[safeIdx] || '';
  const showPhoto = Boolean(activePhotoUrl) && !failedMap[safeIdx];
  const hasMultiplePhotos = verifiedGallery.length > 1;

  const discountPercent =
    product.mrp > product.sellingPrice
      ? Math.round(((product.mrp - product.sellingPrice) / product.mrp) * 100)
      : 0;
  const isLowStock = product.stockQuantity > 0 && product.stockQuantity <= 5;

  return (
    <article
      className={`h-full flex flex-col bg-white rounded-2xl border border-[#E5DAC6] hover:border-[#1B2A21]/45 hover:shadow-[0_12px_28px_-12px_rgba(27,42,33,0.16)] transition-all duration-200 overflow-hidden group relative ${
        compact ? 'w-[200px] sm:w-[228px] shrink-0 snap-start' : 'w-full'
      }`}
      aria-label={`${product.name} (${product.packSize}) by ${product.brand}`}
    >
      {/* Clean Studio Packshot Stage */}
      <div className="relative w-full h-40 sm:h-44 bg-gradient-to-b from-[#FAF8F4]/75 via-white to-[#FAF8F4]/55 border-b border-[#EFEAE0] flex items-center justify-center overflow-hidden">
        {discountPercent > 0 && (
          <span className="absolute top-2.5 left-2.5 z-10 bg-[#0C831F] text-white text-[10px] font-extrabold px-2 py-0.5 rounded-md tracking-wide tabular-nums pointer-events-none shadow-2xs">
            {discountPercent}% OFF
          </span>
        )}

        <button
          type="button"
          onClick={() => onViewDetails(product)}
          aria-label={`View clinical details for ${product.name}, ${product.packSize}`}
          className="w-full h-full flex items-center justify-center p-3 cursor-pointer text-left"
        >
          {showPhoto ? (
            <img
              src={activePhotoUrl}
              alt={`${product.name} (${product.packSize}) by ${product.brand}`}
              width={400}
              height={400}
              loading="lazy"
              decoding="async"
              onError={() => setFailedMap((prev) => ({ ...prev, [safeIdx]: true }))}
              className="w-full h-full object-contain object-center drop-shadow-[0_4px_10px_rgba(27,42,33,0.06)] transition-transform duration-300 ease-out group-hover:scale-[1.04]"
            />
          ) : (
            <MedicinePackVisual
              product={product}
              className="w-full h-full transition-transform duration-300 ease-out group-hover:scale-[1.03]"
            />
          )}
        </button>

        {isLowStock && (
          <span className="absolute bottom-2 left-2.5 z-10 bg-amber-100/95 border border-amber-300 text-amber-950 text-[9.5px] font-extrabold px-2 py-0.5 rounded-md shadow-2xs pointer-events-none">
            Only {product.stockQuantity} left
          </span>
        )}
      </div>

      {/* Subtle Below-Image Packshot Dots (Never Obscures Bottle Labels) */}
      {hasMultiplePhotos && (
        <div
          className="flex items-center justify-center gap-1 py-1 bg-[#FAF8F4]/70 border-b border-[#EFEAE0]"
          role="group"
          aria-label="Switch pack photo view"
        >
          {verifiedGallery.map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setActiveImgIdx(idx)}
              aria-label={`Show pack view ${idx + 1}`}
              aria-pressed={idx === safeIdx}
              className="w-5 h-4 flex items-center justify-center cursor-pointer rounded"
            >
              <span
                className={`h-1.5 rounded-full transition-all ${
                  idx === safeIdx
                    ? 'w-3.5 bg-[#0C831F]'
                    : 'w-1.5 bg-[#94A3B8] hover:bg-[#475569]'
                }`}
              />
            </button>
          ))}
        </div>
      )}

      {/* High-Signal 3-Row Product Body with Exact Baseline Alignment */}
      <div className="p-3 sm:p-3.5 flex flex-col flex-1">
        <div className="flex items-center justify-between gap-2 mb-1 text-[10.5px] sm:text-[11px]">
          <span className="font-bold text-[#0F766E] uppercase tracking-wide truncate">
            {product.brand}
          </span>
          <span className="font-semibold text-[#5C5346] shrink-0 truncate max-w-[48%]">
            {product.packSize}
          </span>
        </div>

        <h3 className="font-bold text-[13px] sm:text-[14px] text-[#181B18] leading-[1.35] min-h-[2.45rem] mb-2">
          <button
            type="button"
            onClick={() => onViewDetails(product)}
            className="block w-full text-left hover:text-[#0C831F] transition-colors cursor-pointer rounded"
          >
            <span className="line-clamp-2">{product.name}</span>
          </button>
        </h3>

        {/* Pinned Baseline Footer */}
        <div className="pt-2.5 mt-auto border-t border-[#EFEAE0] flex flex-col gap-2">
          <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 leading-tight">
            <span className="font-extrabold text-[15px] sm:text-base text-[#181B18] tabular-nums">
              ₹{product.sellingPrice}
            </span>
            {product.mrp > product.sellingPrice && (
              <span className="text-[11px] text-[#8A8277] line-through tabular-nums">
                MRP ₹{product.mrp}
              </span>
            )}
          </div>

          {quantityInCart === 0 ? (
            <button
              type="button"
              onClick={() => onAddToCart(product)}
              className="w-full h-9 rounded-xl bg-[#F2FBF4] hover:bg-[#0C831F] text-[#0C831F] hover:text-white border border-[#0C831F]/45 hover:border-[#0C831F] font-extrabold text-xs tracking-wide transition-colors active:scale-95 flex items-center justify-center gap-1 cursor-pointer"
              aria-label={`Add ${product.name} to cart`}
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>ADD</span>
            </button>
          ) : (
            <div
              className="w-full h-9 flex items-center justify-between px-1 bg-[#0C831F] text-white rounded-xl shadow-xs shadow-[#0C831F]/25 overflow-hidden animate-badge-pop"
              role="group"
              aria-label={`Quantity in cart for ${product.name}`}
            >
              <button
                type="button"
                onClick={() => onUpdateQuantity(product.id, quantityInCart - 1)}
                className="w-9 h-7 rounded-lg hover:bg-[#096B19] transition-colors active:scale-90 flex items-center justify-center cursor-pointer"
                aria-label={`Decrease quantity for ${product.name}`}
              >
                <Minus className="w-3.5 h-3.5 stroke-[2.5]" />
              </button>
              <span
                className="text-xs font-extrabold tabular-nums"
                aria-live="polite"
              >
                {quantityInCart} in Cart
              </span>
              <button
                type="button"
                onClick={() => onUpdateQuantity(product.id, quantityInCart + 1)}
                disabled={quantityInCart >= product.stockQuantity}
                className="w-9 h-7 rounded-lg hover:bg-[#096B19] disabled:opacity-40 transition-colors active:scale-90 flex items-center justify-center cursor-pointer"
                aria-label={`Increase quantity for ${product.name}`}
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              </button>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
