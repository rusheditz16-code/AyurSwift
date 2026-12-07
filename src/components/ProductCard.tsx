'use client';

import React, { useState, useMemo } from 'react';
import { Plus, Minus, ShoppingCart } from 'lucide-react';
import { DeliveryType, Product } from '@/types';
import { isVerifiedProductImageUrl } from '@/lib/storeConfig';
import { LazyMedicinePackVisual } from '@/components/LazyMedicinePackVisual';

interface ProductCardProps {
  product: Product;
  quantityInCart: number;
  onAddToCart: (product: Product) => void;
  onUpdateQuantity: (productId: string, quantity: number) => void;
  onViewDetails: (product: Product) => void;
  onBuyNow?: (product: Product) => void;
  dispatchType?: DeliveryType;
  compact?: boolean;
  priority?: boolean;
}

export const ProductCard = React.memo(function ProductCard({
  product,
  quantityInCart,
  onAddToCart,
  onUpdateQuantity,
  onViewDetails,
  onBuyNow,
  compact = false,
  priority = false,
}: ProductCardProps) {
  const [imgState, setImgState] = useState<{
    key: string;
    idx: number;
    failed: Record<number, boolean>;
  }>({ key: '', idx: 0, failed: {} });

  const verifiedGallery = useMemo(() => {
    const rawList =
      product.images && product.images.length > 0
        ? product.images
        : product.imageUrl
          ? [product.imageUrl]
          : [];
    return rawList.filter((u) => isVerifiedProductImageUrl(u));
  }, [product.images, product.imageUrl]);

  const galleryKey = `${product.id}:${verifiedGallery.length}`;
  const activeImgIdx = imgState.key === galleryKey ? imgState.idx : 0;
  const failedMap = imgState.key === galleryKey ? imgState.failed : {};

  const safeIdx = verifiedGallery.length > 0 ? activeImgIdx % verifiedGallery.length : 0;
  const activePhotoUrl = verifiedGallery[safeIdx] || '';
  const showPhoto = Boolean(activePhotoUrl) && !failedMap[safeIdx];

  const discountPercent =
    product.mrp > product.sellingPrice
      ? Math.round(((product.mrp - product.sellingPrice) / product.mrp) * 100)
      : 0;
  const isLowStock = product.stockQuantity > 0 && product.stockQuantity <= 5;

  return (
    <article
      className={`h-full flex flex-col bg-white rounded-2xl border border-[#E5DAC6] hover:border-[#1B2A21]/45 hover:shadow-[0_12px_28px_-12px_rgba(27,42,33,0.16)] transition-all duration-200 overflow-hidden group relative ${
        priority ? '' : '[content-visibility:auto] [contain-intrinsic-size:290px]'
      } ${
        compact ? 'w-[200px] sm:w-[228px] shrink-0 snap-start' : 'w-full'
      }`}
      aria-label={`${product.name} (${product.packSize}) by ${product.brand}`}
    >
      {/* Uniform 1:1 Studio Packshot Stage (Zero Cropping, Consistent Size) */}
      <div className="pt-2.5 px-2.5 sm:pt-3 sm:px-3">
        <div className="relative w-full aspect-square rounded-xl bg-[#F8F6F2] ring-1 ring-black/[0.04] overflow-hidden">
          {discountPercent > 0 && (
            <span className="absolute top-2 left-2 z-10 bg-[#0C831F] text-white text-[10px] font-extrabold px-2 py-0.5 rounded-md tracking-wide tabular-nums pointer-events-none shadow-2xs">
              {discountPercent}% OFF
            </span>
          )}

          <button
            type="button"
            onClick={() => onViewDetails(product)}
            aria-label={`View clinical details for ${product.name}, ${product.packSize}`}
            className="w-full h-full flex items-center justify-center cursor-pointer text-left"
          >
            {showPhoto ? (
              <img
                src={activePhotoUrl}
                alt={`${product.name} (${product.packSize}) by ${product.brand}`}
                width={400}
                height={400}
                loading={priority ? 'eager' : 'lazy'}
                fetchPriority={priority ? 'high' : undefined}
                decoding="async"
                onError={() =>
                  setImgState((prev) => ({
                    key: galleryKey,
                    idx: prev.key === galleryKey ? prev.idx : 0,
                    failed: { ...(prev.key === galleryKey ? prev.failed : {}), [safeIdx]: true },
                  }))
                }
                className="w-full h-full object-cover object-center transition-transform duration-300 ease-out group-hover:scale-[1.04]"
              />
            ) : (
              <div className="w-full h-full p-3.5 bg-white flex items-center justify-center">
                <LazyMedicinePackVisual
                  product={product}
                  className="w-full h-full transition-transform duration-300 ease-out group-hover:scale-[1.03]"
                />
              </div>
            )}
          </button>

          {isLowStock && (
            <span className="absolute bottom-2 left-2 z-10 bg-amber-100/95 border border-amber-300 text-amber-950 text-[9.5px] font-extrabold px-2 py-0.5 rounded-md shadow-2xs pointer-events-none">
              Only {product.stockQuantity} left
            </span>
          )}
        </div>
      </div>

      {/* High-Signal 3-Row Product Body with Exact Baseline Alignment */}
      <div className="px-3 pb-3 pt-2.5 sm:px-3.5 sm:pb-3.5 sm:pt-2.5 flex flex-col flex-1">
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
            <div className="grid grid-cols-2 gap-1.5 w-full">
              <button
                type="button"
                onClick={() => onAddToCart(product)}
                className="h-9 rounded-xl bg-[#F2FBF4] hover:bg-[#0C831F] text-[#0C831F] hover:text-white border border-[#0C831F]/45 hover:border-[#0C831F] font-extrabold text-xs tracking-wide transition-colors active:scale-95 flex items-center justify-center gap-1 cursor-pointer"
                aria-label={`Add ${product.name} to cart`}
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>ADD</span>
              </button>
              <button
                type="button"
                onClick={() => (onBuyNow ? onBuyNow(product) : onAddToCart(product))}
                className="h-9 rounded-xl bg-[#0C831F] hover:bg-[#096B19] text-white font-extrabold text-xs tracking-wide shadow-xs shadow-[#0C831F]/20 transition-all active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer"
                aria-label={`Buy ${product.name} now`}
              >
                <ShoppingCart className="w-3.5 h-3.5 stroke-[2.2]" />
                <span>BUY</span>
              </button>
            </div>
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
});
